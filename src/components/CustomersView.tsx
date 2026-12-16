import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  ExternalLink,
  FileCheck2,
  FileSpreadsheet,
  Plus,
  Pencil,
  Search,
  UserPlus,
  X,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { Customer, NavSection } from '../types/visibyl';
import { formatDate, formatNaira } from '../utils/formatters';

interface CustomersViewProps {
  initialSelectedId?: string | null;
  onNavigate?: (section: NavSection) => void;
  onOpenOnboarding?: (formId: string) => void;
}

export const CustomersView: React.FC<CustomersViewProps> = ({
  initialSelectedId,
  onNavigate,
  onOpenOnboarding,
}) => {
  const { firebaseUser, staffProfile, isAdmin, isSuperAdmin } = useAuth();
  const {
    customers,
    customerReferrals,
    projects,
    projectFinancials,
    invoices,
    payments,
    onboardingForms,
    staffPublic,
    settings,
    createCustomer,
    updateCustomer,
    deleteCustomer,
    createCustomerReferral,
    recordCustomerReferralPayment,
    createProject,
    createOnboardingForm,
  } = useData();

  const [search, setSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(() =>
    initialSelectedId ? customers.find((c) => c.id === initialSelectedId) || null : null
  );
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quickMsg, setQuickMsg] = useState<string | null>(null);
  const [showAddProject, setShowAddProject] = useState(false);
  const [showAddReferral, setShowAddReferral] = useState(false);
  const [payingReferral, setPayingReferral] = useState<string | null>(null);
  const [referralPayment, setReferralPayment] = useState({ amount: '', reference: '' });
  const [projectForm, setProjectForm] = useState({ title: '', serviceType: '', agreedPrice: '', startDate: new Date().toISOString().slice(0,10), deadline: '', description: '' });
  const [referralForm, setReferralForm] = useState({ referredCustomerName: '', referredBusinessName: '', serviceDescription: '', referralAmount: '', notes: '' });
  const [editForm, setEditForm] = useState({ fullName: '', businessName: '', phone: '', email: '', businessAddress: '', businessCategory: '', websiteUrl: '', otherService: '', dealClosedDate: '', domainPurchaseDate: '', websiteType: '' as '' | 'static' | 'automated' | 'school_management' | 'business_management' | 'cac_registration' | 'social_media_management' | 'social_media_boost' | 'other', agreedProjectAmount: '', amountPaid: '', notes: '', salesRepUid: '', salesRepName: '' });

  const [form, setForm] = useState({
    fullName: '',
    businessName: '',
    phone: '',
    email: '',
    businessAddress: '',
    businessCategory: '',
    websiteUrl: '',
    websiteType: '' as '' | 'static' | 'automated' | 'school_management' | 'business_management' | 'cac_registration' | 'social_media_management' | 'social_media_boost' | 'other',
    agreedProjectAmount: '',
    amountPaid: '',
    salesRepUid: firebaseUser?.uid || '',
    notes: '',
  });

  useEffect(() => {
    if (!selectedCustomer) return;
    const latest = customers.find((customer) => customer.id === selectedCustomer.id);
    if (latest && latest.updatedAt !== selectedCustomer.updatedAt) setSelectedCustomer(latest);
  }, [customers, selectedCustomer]);

  // Banking-style multi-field search (Name, Business, Phone, Email, Customer ID, Account Number)
  const filteredCustomers = useMemo(() => {
    const rawQuery = search.trim();
    if (!rawQuery) return customers;
    const q = rawQuery.toLocaleLowerCase();
    const digitsQuery = rawQuery.replace(/\D/g, '');
    return customers.filter((c) => {
      const values = [c.fullName, c.businessName, c.phone, c.email, c.customerCode, c.accountNumber];
      const textMatch = values.some((value) =>
        String(value ?? '').toLocaleLowerCase().includes(q)
      );
      const accountDigits = String(c.accountNumber ?? '').replace(/\D/g, '');
      const codeDigits = String(c.customerCode ?? '').replace(/\D/g, '');
      const numericMatch = digitsQuery.length >= 2 &&
        (accountDigits.includes(digitsQuery) || codeDigits.includes(digitsQuery));
      return textMatch || numericMatch;
    });
  }, [customers, search]);

  const activeSalesReps = staffPublic.filter(
    (s) => s.employmentStatus === 'active' && ['sales', 'admin', 'super_admin'].includes(s.role)
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const assignedRep = activeSalesReps.find((s) => s.uid === form.salesRepUid);
      const created = await createCustomer({
        fullName: form.fullName,
        businessName: form.businessName,
        phone: form.phone,
        email: form.email,
        businessAddress: form.businessAddress,
        businessCategory: form.businessCategory,
        websiteUrl: form.websiteUrl,
        websiteType: form.websiteType,
        otherService: form.otherService,
        dealClosedDate: form.dealClosedDate,
        domainPurchaseDate: form.domainPurchaseDate,
        agreedProjectAmount: Number(form.agreedProjectAmount || 0),
        amountPaid: Number(form.amountPaid || 0),
        salesRepUid: form.salesRepUid || firebaseUser?.uid,
        salesRepName: assignedRep?.fullName || staffProfile?.fullName || 'VISIBYL Rep',
        notes: form.notes,
      });
      setShowAddModal(false);
      setSelectedCustomer(created);
      setForm({
        fullName: '',
        businessName: '',
        phone: '',
        email: '',
        businessAddress: '',
        businessCategory: '',
        websiteUrl: '',
        websiteType: '',
        otherService: '',
        dealClosedDate: '',
        domainPurchaseDate: '',
        agreedProjectAmount: '',
        amountPaid: '',
        salesRepUid: firebaseUser?.uid || '',
        notes: '',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register customer.');
    } finally {
      setSaving(false);
    }
  };

  const openEditCustomer = (customer: Customer) => {
    setEditForm({
      fullName: customer.fullName || '',
      businessName: customer.businessName || '',
      phone: customer.phone || '',
      email: customer.email || '',
      businessAddress: customer.businessAddress || '',
      businessCategory: customer.businessCategory || '',
      websiteUrl: customer.websiteUrl || '',
      websiteType: customer.websiteType || '',
      otherService: customer.otherService || '',
      dealClosedDate: customer.dealClosedDate || '',
      domainPurchaseDate: customer.domainPurchaseDate || '',
      agreedProjectAmount: String(customer.agreedProjectAmount ?? 0),
      amountPaid: String(customer.amountPaid ?? 0),
      notes: customer.notes || '',
      salesRepUid: customer.salesRepUid || '',
      salesRepName: customer.salesRepName || '',
    });
    setEditingCustomer(customer);
    setError(null);
  };

  const handleUpdateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCustomer) return;
    setSaving(true);
    setError(null);
    try {
      const assignedRep = isSuperAdmin ? staffPublic.find((staff) => staff.uid === editForm.salesRepUid) : undefined;
      const updates = { ...editForm, agreedProjectAmount: Number(editForm.agreedProjectAmount || 0), amountPaid: Number(editForm.amountPaid || 0), ...(isSuperAdmin && assignedRep ? { salesRepUid: assignedRep.uid, salesRepName: assignedRep.fullName } : {}) };
      await updateCustomer(editingCustomer.id, updates);
      setSelectedCustomer({ ...editingCustomer, ...updates });
      setEditingCustomer(null);
      setQuickMsg('Customer details updated successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update customer.');
    } finally {
      setSaving(false);
    }
  };


  const handleDeleteCustomer = async (customer: Customer) => {
    if (!isSuperAdmin) return;
    const confirmed = window.confirm(`Permanently delete customer ${customer.businessName} (${customer.customerCode})? Financial history and linked records are retained.`);
    if (!confirmed) return;
    setSaving(true); setError(null);
    try {
      await deleteCustomer(customer.id);
      setSelectedCustomer(null);
      setQuickMsg('Customer record deleted. Linked financial and project history has been retained.');
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to delete customer.'); }
    finally { setSaving(false); }
  };

  const handlePaidInFullToggle = async (checked: boolean) => {
    if (!selectedCustomer) return;
    if (checked && customerBalance > 0) {
      setQuickMsg('This customer still has an outstanding balance. Record and confirm the outstanding payments first, then mark the account as paid in full.');
      return;
    }
    setSaving(true);
    try {
      const now = new Date().toISOString();
      await updateCustomer(selectedCustomer.id, { paidInFull: checked, paidInFullAt: checked ? now : '', paidInFullByUid: checked ? (firebaseUser?.uid || '') : '' });
      setSelectedCustomer({ ...selectedCustomer, paidInFull: checked, paidInFullAt: checked ? now : '', paidInFullByUid: checked ? (firebaseUser?.uid || '') : '', updatedAt: now });
      setQuickMsg(checked ? 'Customer account marked Paid in Full.' : 'Paid in Full status switched off.');
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to update payment status.'); }
    finally { setSaving(false); }
  };

  const handleAddProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer) return;
    setSaving(true); setError(null);
    try {
      const rep = staffPublic.find((staff) => staff.uid === selectedCustomer.salesRepUid);
      await createProject({ title: projectForm.title, serviceType: projectForm.serviceType, customer: selectedCustomer, salesRepUid: selectedCustomer.salesRepUid, salesRepName: selectedCustomer.salesRepName || rep?.fullName || 'VISIBYL Rep', agreedPrice: Number(projectForm.agreedPrice || 0), startDate: projectForm.startDate, deadline: projectForm.deadline, description: projectForm.description });
      setShowAddProject(false);
      setProjectForm({ title: '', serviceType: '', agreedPrice: '', startDate: new Date().toISOString().slice(0,10), deadline: '', description: '' });
      setQuickMsg('New project/service added to this customer account. Its financial record is now linked to the customer profile.');
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to add this project.'); }
    finally { setSaving(false); }
  };

  const handleAddReferral = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer) return;
    setSaving(true); setError(null);
    try {
      await createCustomerReferral({ customer: selectedCustomer, ...referralForm, referralAmount: Number(referralForm.referralAmount) });
      setShowAddReferral(false);
      setReferralForm({ referredCustomerName: '', referredBusinessName: '', serviceDescription: '', referralAmount: '', notes: '' });
      setQuickMsg('Referral reward added to this customer account.');
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to add referral.'); }
    finally { setSaving(false); }
  };

  const handleReferralPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingReferral) return;
    setSaving(true); setError(null);
    try {
      await recordCustomerReferralPayment(payingReferral, Number(referralPayment.amount), referralPayment.reference);
      setPayingReferral(null);
      setReferralPayment({ amount: '', reference: '' });
      setQuickMsg('Referral payment recorded and added to company expenses.');
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to record referral payment.'); }
    finally { setSaving(false); }
  };

  const handleQuickOnboarding = async (cust: Customer) => {
    const created = await createOnboardingForm({
      customer: cust,
      servicePurchased: settings.services[0],
    });
    const link = `${window.location.origin}/?onboard=${created.id}`;
    await navigator.clipboard?.writeText(link).catch(() => {});
    setQuickMsg(`Private onboarding form ${created.formCode} generated and link copied to clipboard.`);
  };

  const customerProjects = selectedCustomer
    ? projects.filter((p) => p.customerId === selectedCustomer.id)
    : [];
  const customerInvoices = selectedCustomer
    ? invoices.filter((i) => i.customerId === selectedCustomer.id)
    : [];
  const customerPayments = selectedCustomer
    ? payments.filter((p) => p.customerId === selectedCustomer.id)
    : [];
  const customerForms = selectedCustomer
    ? onboardingForms.filter((f) => f.customerId === selectedCustomer.id)
    : [];

  const customerReferralsList = selectedCustomer ? customerReferrals.filter((item) => item.customerId === selectedCustomer.id) : [];
  const referralEarned = customerReferralsList.reduce((sum, item) => sum + Number(item.referralAmount || 0), 0);
  const referralPaid = customerReferralsList.reduce((sum, item) => sum + Number(item.amountPaid || 0), 0);

  const customerTotalAgreed = customerProjects.length > 0 ? customerProjects.reduce((sum, project) => sum + Number(projectFinancials.get(project.id)?.agreedPrice || 0), 0) : Number(selectedCustomer?.agreedProjectAmount || 0);
  const customerTotalPaid = customerProjects.length > 0
    ? customerPayments.filter((p) => p.verificationStatus === 'confirmed').reduce((s, p) => s + p.amount, 0)
    : Number(selectedCustomer?.amountPaid || 0);
  const customerBalance = customerProjects.length > 0
    ? customerProjects.reduce((s, p) => s + (projectFinancials.get(p.id)?.outstandingBalance || 0), 0)
    : Number(selectedCustomer?.outstandingBalance || 0);

  return (
    <div className="space-y-6">
      {/* Header & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Customer Accounts</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Search by Customer ID, 10-digit Account Number, name, phone, or email.
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0144D8] text-white text-xs font-semibold hover:bg-[#0133A6] transition-colors whitespace-nowrap self-start"
        >
          <UserPlus className="w-4 h-4" />
          <span>Register Customer</span>
        </button>
      </div>

      {/* Banking-Style Search Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 flex items-center gap-3">
        <Search className="w-4 h-4 text-slate-400 ml-2 shrink-0" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Banking lookup: Enter Name, Business, VSB-CUS-..., 308... Account No, Phone, or Email"
          className="w-full text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
        />
        {search && (
          <button onClick={() => setSearch('')} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6">
        {/* Customer Directory Table/List */}
        {!selectedCustomer && <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700">
              {filteredCustomers.length} Registered Customer{filteredCustomers.length === 1 ? '' : 's'}
            </span>
          </div>
          {filteredCustomers.length === 0 ? (
            <div className="p-10 text-center">
              <Building2 className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700">No customers match your search</p>
              <p className="text-xs text-slate-500 mt-1">Register a customer to auto-generate their Customer ID and Account Number.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[640px] overflow-y-auto">
              {filteredCustomers.map((c) => {
                const isSelected = selectedCustomer?.id === c.id;
                return (
                  <button
                    key={c.id}
                    onClick={() => {
                      setSelectedCustomer(c);
                      setQuickMsg(null);
                    }}
                    className={`w-full text-left p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition-colors ${
                      isSelected ? 'bg-[#F0F5FF]' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-slate-500 font-mono-tabular">
                        <span className="font-semibold text-[#0144D8]">{c.customerCode}</span>
                        <span>·</span>
                        <span>Acct {c.accountNumber}</span>
                      </div>
                      <p className="text-sm font-bold text-slate-900 mt-1 truncate">{c.businessName}</p>
                      <p className="text-xs text-slate-600 truncate">
                        {c.fullName} · {c.phone} · {c.email}
                      </p>
                    </div>
                    <div className="sm:text-right text-xs text-slate-500 shrink-0">
                      <p>Rep: {c.salesRepName}</p>
                      <p className="font-mono-tabular mt-0.5">{formatDate(c.registrationDate)}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>}

        {/* Customer 360 Profile */}
        {selectedCustomer && (
          <div className="w-full bg-white border border-slate-200 rounded-xl p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
              <button onClick={() => setSelectedCustomer(null)} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50">← Back to Customers</button>
              <div>
                <p className="text-xs font-mono-tabular font-semibold text-[#0144D8]">
                  {selectedCustomer.customerCode} · Account #{selectedCustomer.accountNumber}
                </p>
                <h3 className="text-xl font-bold text-slate-900 mt-1">{selectedCustomer.businessName}</h3>
                <p className="text-xs text-slate-600 mt-1">
                  {selectedCustomer.fullName} · {selectedCustomer.phone ? <a href={`https://wa.me/${selectedCustomer.phone.replace(/\D/g, '').replace(/^0/, '234')}`} target="_blank" rel="noreferrer" className="text-emerald-700 underline">{selectedCustomer.phone}</a> : 'No phone'} · {selectedCustomer.email}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">{selectedCustomer.businessAddress}</p>
              </div>
            </div>

            {quickMsg && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
                {quickMsg}
              </div>
            )}

            {/* Complete customer information */}
            <section className="rounded-xl border border-slate-200 p-4 space-y-4">
              <h4 className="text-sm font-bold text-slate-900">Customer & Service Details</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div><p className="text-xs text-slate-500 mb-1">Customer WhatsApp</p>{selectedCustomer.phone ? <a href={`https://wa.me/${selectedCustomer.phone.replace(/\D/g, '').replace(/^0/, '234')}`} target="_blank" rel="noreferrer" className="font-semibold text-emerald-700 underline">{selectedCustomer.phone} · Open WhatsApp chat</a> : <p className="text-slate-500">No phone number recorded</p>}</div>
                <div><p className="text-xs text-slate-500 mb-1">Customer Email</p>{selectedCustomer.email ? <a href={`mailto:${selectedCustomer.email}`} className="font-semibold text-blue-700 underline break-all">{selectedCustomer.email}</a> : <p className="text-slate-500">Not recorded</p>}</div>
                <div><p className="text-xs text-slate-500 mb-1">Service Type</p><p className="font-semibold text-slate-800">{({ static: 'Static Website', automated: 'Fully Automated Website', school_management: 'School Management System', business_management: 'Business Management System', cac_registration: 'CAC Registration', social_media_management: 'Social Media Accounts Management', social_media_boost: 'Social Media Account Boost', other: 'Other' } as Record<string, string>)[selectedCustomer.websiteType || ''] || 'Not specified'}</p>{selectedCustomer.websiteType === 'other' && <p className="text-slate-700 mt-1">{selectedCustomer.otherService || 'Service description not added'}</p>}</div>
                <div><p className="text-xs text-slate-500 mb-1">Customer Website URL</p>{selectedCustomer.websiteUrl ? <a href={selectedCustomer.websiteUrl.match(/^https?:\/\//i) ? selectedCustomer.websiteUrl : `https://${selectedCustomer.websiteUrl}`} target="_blank" rel="noreferrer" className="font-semibold text-blue-700 underline break-all">{selectedCustomer.websiteUrl}</a> : <p className="text-slate-500">No website URL has been added. Use Edit Customer to enter it.</p>}</div>
                <div><p className="text-xs text-slate-500 mb-1">Date Deal Was Closed</p><p className="font-semibold text-slate-800">{selectedCustomer.dealClosedDate || 'Not recorded'}</p></div>
                <div><p className="text-xs text-slate-500 mb-1">Date Domain Was Bought</p><p className="font-semibold text-slate-800">{selectedCustomer.domainPurchaseDate || 'Not recorded'}</p></div>
                <div><p className="text-xs text-slate-500 mb-1">Agreed Project Amount</p><p className="font-semibold text-slate-800">{formatNaira(customerTotalAgreed)}</p></div>
                <div><p className="text-xs text-slate-500 mb-1">Amount Paid (Customer Record)</p><p className="font-semibold text-emerald-700">{formatNaira(Number(selectedCustomer.amountPaid || 0))}</p></div>
              </div>
            </section>


            <section className="rounded-xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div><h4 className="text-sm font-bold text-slate-900">Account Payment Status</h4><p className="text-xs text-slate-500 mt-1">This status does not create a payment entry. Confirmed transactions remain the source of financial balances.</p></div>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700"><input type="checkbox" checked={Boolean(selectedCustomer.paidInFull)} disabled={!isSuperAdmin || saving} onChange={(e) => handlePaidInFullToggle(e.target.checked)} className="h-4 w-4 rounded border-slate-300" /> Paid in Full</label>
              </div>
              <p className={`text-xs font-semibold ${selectedCustomer.paidInFull ? 'text-emerald-700' : 'text-amber-700'}`}>{selectedCustomer.paidInFull ? 'Account marked as fully paid.' : 'Account is not marked as fully paid.'}</p>
            </section>

            {/* Quick Financial Summary */}
            <div className="grid grid-cols-3 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4">
              <div>
                <p className="text-[11px] text-slate-500">Confirmed Paid</p>
                <p className="text-base font-bold font-mono-tabular text-emerald-700 mt-0.5">
                  {formatNaira(customerTotalPaid)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Outstanding Balance</p>
                <p className="text-base font-bold font-mono-tabular text-amber-700 mt-0.5">
                  {formatNaira(customerBalance)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Projects</p>
                <p className="text-base font-bold font-mono-tabular text-slate-900 mt-0.5">
                  {customerProjects.length}
                </p>
              </div>
            </div>

            <div className="flex justify-end">
              <button onClick={() => openEditCustomer(selectedCustomer)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                <Pencil className="w-3.5 h-3.5" /> Edit Customer
              </button>
              {isSuperAdmin && <button onClick={() => handleDeleteCustomer(selectedCustomer)} disabled={saving} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-200 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"><Trash2 className="w-3.5 h-3.5" /> Delete Customer</button>}
            </div>

            {/* Quick Actions */}
            <div className="flex flex-wrap gap-2.5">
              {isSuperAdmin && <button onClick={() => setShowAddProject(true)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0144D8] text-white text-xs font-semibold hover:bg-[#0133A6]"><Plus className="w-3.5 h-3.5" /> Add Another Project / Service</button>}
              {(isAdmin || (selectedCustomer.salesRepUid === firebaseUser?.uid)) && <button onClick={() => setShowAddReferral(true)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50"><UserPlus className="w-3.5 h-3.5" /> Add Customer Referral</button>}

              <button
                onClick={() => handleQuickOnboarding(selectedCustomer)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0144D8] text-white text-xs font-semibold hover:bg-[#0133A6]"
              >
                <FileCheck2 className="w-3.5 h-3.5" />
                <span>Generate Onboarding Link</span>
              </button>
              {onNavigate && (
                <button
                  onClick={() => onNavigate('invoices')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Go to Invoices</span>
                </button>
              )}
            </div>

            {/* Linked Projects */}
            <div>
              <h4 className="text-xs font-bold text-slate-800 mb-2">Projects ({customerProjects.length})</h4>
              {customerProjects.length === 0 ? (
                <p className="text-xs text-slate-500">No projects linked yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
                  {customerProjects.map((p) => {
                    const fin = projectFinancials.get(p.id);
                    return (
                      <div key={p.id} className="px-4 py-3 flex items-center justify-between gap-2 text-xs">
                        <div>
                          <p className="font-semibold text-slate-900">{p.title}</p>
                          <p className="text-slate-500 font-mono-tabular">{p.projectCode} · {p.status} · {p.progressPercent}%</p>
                        </div>
                        {fin && (
                          <div className="text-right font-mono-tabular">
                            <p className="font-bold text-slate-900">{formatNaira(fin.agreedPrice)}</p>
                            <p className="text-emerald-700">Paid: {formatNaira(fin.totalPaid)}</p><p className="text-slate-500">Bal: {formatNaira(fin.outstandingBalance)} · {fin.paymentStatus}</p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>


            <section className="rounded-xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between gap-3"><div><h4 className="text-sm font-bold text-slate-900">Customer Referral Earnings</h4><p className="text-xs text-slate-500 mt-1">Referrals made by this customer and rewards earned.</p></div>{(isAdmin || selectedCustomer.salesRepUid === firebaseUser?.uid) && <button onClick={() => setShowAddReferral(true)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold">Add Referral</button>}</div>
              <div className="grid grid-cols-3 gap-2"><div className="rounded-lg bg-slate-50 p-3"><p className="text-[11px] text-slate-500">Total Earned</p><p className="text-sm font-bold">{formatNaira(referralEarned)}</p></div><div className="rounded-lg bg-slate-50 p-3"><p className="text-[11px] text-slate-500">Paid</p><p className="text-sm font-bold text-emerald-700">{formatNaira(referralPaid)}</p></div><div className="rounded-lg bg-slate-50 p-3"><p className="text-[11px] text-slate-500">Outstanding</p><p className="text-sm font-bold text-amber-700">{formatNaira(Math.max(0, referralEarned-referralPaid))}</p></div></div>
              {customerReferralsList.length === 0 ? <p className="text-xs text-slate-500">No referrals recorded for this customer yet.</p> : <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">{customerReferralsList.map((referral) => <div key={referral.id} className="p-3 flex flex-wrap items-center justify-between gap-3 text-xs"><div className="min-w-0"><p className="font-semibold text-slate-900">{referral.referredBusinessName || referral.referredCustomerName}</p><p className="text-slate-500">{referral.serviceDescription} · {referral.paymentStatus.replace('_',' ')}</p><p className="text-slate-500">Earned {formatNaira(referral.referralAmount)} · Paid {formatNaira(referral.amountPaid)}</p></div>{isSuperAdmin && referral.paymentStatus !== 'paid' && <button onClick={() => {setPayingReferral(referral.id);setReferralPayment({amount:String(Math.max(0,referral.referralAmount-referral.amountPaid)),reference:''});}} className="rounded-lg bg-emerald-600 px-3 py-2 text-white font-semibold">Record Payout</button>}</div>)}</div>}
            </section>

            {/* Linked Onboarding Forms & Uploaded Files */}
            <div>
              <h4 className="text-xs font-bold text-slate-800 mb-2">Onboarding Forms & Documents ({customerForms.length})</h4>
              {customerForms.length === 0 ? (
                <p className="text-xs text-slate-500">No onboarding forms generated yet.</p>
              ) : (
                <div className="space-y-2">
                  {customerForms.map((f) => (
                    <div key={f.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-slate-900 font-mono-tabular">
                            {f.formCode} · {f.servicePurchased}
                          </p>
                          <p className="text-[11px] text-slate-500">Status: {f.status}</p>
                        </div>
                        {onOpenOnboarding && (
                          <button
                            onClick={() => onOpenOnboarding(f.id)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0144D8] hover:underline"
                          >
                            <span>Open Brief</span>
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                      {(f.logoUrl || (f.attachmentUrls && f.attachmentUrls.length > 0)) && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {f.logoUrl && (
                            <a href={f.logoUrl} target="_blank" rel="noreferrer" className="text-[11px] font-semibold text-[#0144D8] underline">
                              Business Logo
                            </a>
                          )}
                          {f.attachmentUrls?.map((att, idx) => (
                            <a key={idx} href={att.url} target="_blank" rel="noreferrer" className="text-[11px] text-slate-700 underline">
                              {att.name}
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Linked Invoices & Payments */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <h4 className="text-xs font-bold text-slate-800 mb-2">Invoices ({customerInvoices.length})</h4>
                {customerInvoices.length === 0 ? (
                  <p className="text-xs text-slate-500">No invoices yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
                    {customerInvoices.map((inv) => (
                      <div key={inv.id} className="px-3.5 py-2.5 flex items-center justify-between text-xs">
                        <div>
                          <p className="font-mono-tabular font-semibold text-slate-900">{inv.invoiceNumber}</p>
                          <p className="text-slate-500">{inv.status}</p>
                        </div>
                        <span className="font-mono-tabular font-bold text-slate-900">{formatNaira(inv.totalAmount)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-800 mb-2">Transactions ({customerPayments.length})</h4>
                {customerPayments.length === 0 ? (
                  <p className="text-xs text-slate-500">No payments yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
                    {customerPayments.map((pay) => (
                      <div key={pay.id} className="px-3.5 py-2.5 flex items-center justify-between text-xs">
                        <div>
                          <p className="font-mono-tabular font-semibold text-slate-900">{pay.receiptNumber}</p>
                          <p className="text-slate-500 capitalize">{pay.verificationStatus}</p>
                        </div>
                        <span className="font-mono-tabular font-bold text-emerald-700">{formatNaira(pay.amount)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>


      {showAddProject && selectedCustomer && <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"><div className="bg-white rounded-2xl max-w-lg w-full p-5 max-h-[90vh] overflow-y-auto"><div className="flex justify-between items-center border-b pb-3"><h3 className="font-bold">Add Project or Service</h3><button type="button" onClick={()=>setShowAddProject(false)}><X className="w-4 h-4"/></button></div><form onSubmit={handleAddProject} className="mt-4 space-y-3"><label className="block text-xs font-semibold">Project / Service Name *<input required value={projectForm.title} onChange={e=>setProjectForm({...projectForm,title:e.target.value})} placeholder="e.g. Company website redesign" className="mt-1 w-full rounded-lg border p-2.5 text-sm"/></label><label className="block text-xs font-semibold">Service Category *<input required value={projectForm.serviceType} onChange={e=>setProjectForm({...projectForm,serviceType:e.target.value})} placeholder="e.g. Website, Social Media Management, Marketing" className="mt-1 w-full rounded-lg border p-2.5 text-sm"/></label><label className="block text-xs font-semibold">Agreed Amount (₦) *<input required type="number" min="0" value={projectForm.agreedPrice} onChange={e=>setProjectForm({...projectForm,agreedPrice:e.target.value})} className="mt-1 w-full rounded-lg border p-2.5 text-sm"/></label><div className="grid grid-cols-2 gap-3"><label className="block text-xs font-semibold">Start Date<input required type="date" value={projectForm.startDate} onChange={e=>setProjectForm({...projectForm,startDate:e.target.value})} className="mt-1 w-full rounded-lg border p-2.5 text-sm"/></label><label className="block text-xs font-semibold">Deadline<input required type="date" min={projectForm.startDate} value={projectForm.deadline} onChange={e=>setProjectForm({...projectForm,deadline:e.target.value})} className="mt-1 w-full rounded-lg border p-2.5 text-sm"/></label></div><label className="block text-xs font-semibold">Description / Notes<textarea rows={3} value={projectForm.description} onChange={e=>setProjectForm({...projectForm,description:e.target.value})} className="mt-1 w-full rounded-lg border p-2.5 text-sm"/></label><p className="text-[11px] text-slate-500">This creates a new project and its own financial record under the existing customer.</p><div className="flex justify-end gap-2"><button type="button" onClick={()=>setShowAddProject(false)} className="rounded-lg border px-4 py-2 text-xs">Cancel</button><button disabled={saving} className="rounded-lg bg-[#0144D8] text-white px-4 py-2 text-xs font-semibold">{saving?'Saving…':'Add to Customer Account'}</button></div></form></div></div>}
      {showAddReferral && selectedCustomer && <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"><div className="bg-white rounded-2xl max-w-lg w-full p-5 max-h-[90vh] overflow-y-auto"><div className="flex justify-between items-center border-b pb-3"><h3 className="font-bold">Add Customer Referral</h3><button type="button" onClick={()=>setShowAddReferral(false)}><X className="w-4 h-4"/></button></div><form onSubmit={handleAddReferral} className="mt-4 space-y-3"><label className="block text-xs font-semibold">Referred Customer Name *<input required value={referralForm.referredCustomerName} onChange={e=>setReferralForm({...referralForm,referredCustomerName:e.target.value})} className="mt-1 w-full rounded-lg border p-2.5 text-sm"/></label><label className="block text-xs font-semibold">Referred Business Name<input value={referralForm.referredBusinessName} onChange={e=>setReferralForm({...referralForm,referredBusinessName:e.target.value})} className="mt-1 w-full rounded-lg border p-2.5 text-sm"/></label><label className="block text-xs font-semibold">Service Referred *<input required value={referralForm.serviceDescription} onChange={e=>setReferralForm({...referralForm,serviceDescription:e.target.value})} placeholder="e.g. Website development" className="mt-1 w-full rounded-lg border p-2.5 text-sm"/></label><label className="block text-xs font-semibold">Referral Reward (₦) *<input required type="number" min="1" value={referralForm.referralAmount} onChange={e=>setReferralForm({...referralForm,referralAmount:e.target.value})} className="mt-1 w-full rounded-lg border p-2.5 text-sm"/></label><label className="block text-xs font-semibold">Notes<textarea rows={2} value={referralForm.notes} onChange={e=>setReferralForm({...referralForm,notes:e.target.value})} className="mt-1 w-full rounded-lg border p-2.5 text-sm"/></label><div className="flex justify-end gap-2"><button type="button" onClick={()=>setShowAddReferral(false)} className="rounded-lg border px-4 py-2 text-xs">Cancel</button><button disabled={saving} className="rounded-lg bg-[#0144D8] text-white px-4 py-2 text-xs font-semibold">{saving?'Saving…':'Save Referral'}</button></div></form></div></div>}
      {payingReferral && <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"><div className="bg-white rounded-2xl max-w-sm w-full p-5"><h3 className="font-bold">Record Referral Payout</h3><form onSubmit={handleReferralPayment} className="mt-4 space-y-3"><label className="block text-xs font-semibold">Amount Paid (₦)<input required type="number" min="1" value={referralPayment.amount} onChange={e=>setReferralPayment({...referralPayment,amount:e.target.value})} className="mt-1 w-full rounded-lg border p-2.5 text-sm"/></label><label className="block text-xs font-semibold">Payment Reference *<input required value={referralPayment.reference} onChange={e=>setReferralPayment({...referralPayment,reference:e.target.value})} className="mt-1 w-full rounded-lg border p-2.5 text-sm"/></label><div className="flex justify-end gap-2"><button type="button" onClick={()=>setPayingReferral(null)} className="rounded-lg border px-4 py-2 text-xs">Cancel</button><button disabled={saving} className="rounded-lg bg-emerald-600 text-white px-4 py-2 text-xs font-semibold">{saving?'Saving…':'Record Payment'}</button></div></form></div></div>}

      {editingCustomer && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900">Edit Customer Details</h3>
              <button type="button" onClick={() => setEditingCustomer(null)} className="p-2 rounded-lg text-slate-400 hover:bg-slate-100"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleUpdateCustomer} className="mt-4 space-y-3">
              {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}
              {([
                ['fullName', 'Full Name'], ['businessName', 'Business Name'], ['phone', 'Phone Number'],
                ['email', 'Email Address'], ['businessCategory', 'Business Category'], ['businessAddress', 'Business Address'],
              ] as const).map(([key, label]) => (
                <div key={key}>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{label}</label>
                  <input required={['fullName', 'businessName', 'phone', 'email', 'businessAddress'].includes(key)} type={key === 'email' ? 'email' : 'text'} value={editForm[key]} onChange={(e) => setEditForm({ ...editForm, [key]: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
              ))}
              <div className="border-t border-slate-200 pt-3">
                <h4 className="text-xs font-bold text-slate-800 mb-3">Website / Service Details</h4>
                <div className="space-y-3">
                  <div><label className="block text-xs font-semibold text-slate-700 mb-1">Website URL</label><input type="url" placeholder="https://example.com" value={editForm.websiteUrl} onChange={(e) => setEditForm({ ...editForm, websiteUrl: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></div>
                  <div><label className="block text-xs font-semibold text-slate-700 mb-1">Service Type</label><select value={editForm.websiteType} onChange={(e) => setEditForm({ ...editForm, websiteType: e.target.value as '' | 'static' | 'automated' | 'school_management' | 'business_management' | 'cac_registration' | 'social_media_management' | 'social_media_boost' | 'other' })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"><option value="">Not specified</option><option value="static">Static Website</option><option value="automated">Fully Automated Website</option><option value="school_management">School Management System</option><option value="business_management">Business Management System</option><option value="cac_registration">CAC Registration</option><option value="social_media_management">Social Media Accounts Management</option><option value="social_media_boost">Social Media Account Boost</option><option value="other">Other (Specify)</option></select></div>
                  {editForm.websiteType === 'other' && <div><label className="block text-xs font-semibold text-slate-700 mb-1">Other Business / Service</label><input required value={editForm.otherService} onChange={(e) => setEditForm({ ...editForm, otherService: e.target.value })} placeholder="Enter the service provided" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></div>}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3"><div><label className="block text-xs font-semibold text-slate-700 mb-1">Date Deal Was Closed</label><input type="date" value={editForm.dealClosedDate} onChange={(e) => setEditForm({ ...editForm, dealClosedDate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></div><div><label className="block text-xs font-semibold text-slate-700 mb-1">Date Domain Was Bought</label><input type="date" value={editForm.domainPurchaseDate} onChange={(e) => setEditForm({ ...editForm, domainPurchaseDate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></div></div>
                </div>
              </div>
              {isSuperAdmin && <div className="border-t border-slate-200 pt-3"><h4 className="text-xs font-bold text-slate-800 mb-2">Deal Ownership</h4><label className="block text-xs font-semibold text-slate-700 mb-1">Person who closed this deal</label><select value={editForm.salesRepUid} onChange={(e) => { const rep = staffPublic.find((staff) => staff.uid === e.target.value); setEditForm({ ...editForm, salesRepUid: e.target.value, salesRepName: rep?.fullName || "" }); }} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"><option value="">Select salesperson</option>{staffPublic.filter((staff) => staff.employmentStatus === "active").map((staff) => <option key={staff.uid} value={staff.uid}>{staff.fullName} · {staff.department}</option>)}</select></div>}
              <div className="border-t border-slate-200 pt-3"><h4 className="text-xs font-bold text-slate-800 mb-3">Important Dates</h4><div className="grid grid-cols-1 sm:grid-cols-2 gap-3"><div><label className="block text-xs font-semibold text-slate-700 mb-1">Date Deal Was Closed</label><input type="date" value={editForm.dealClosedDate} onChange={(e) => setEditForm({ ...editForm, dealClosedDate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></div><div><label className="block text-xs font-semibold text-slate-700 mb-1">Date Domain Was Bought</label><input type="date" value={editForm.domainPurchaseDate} onChange={(e) => setEditForm({ ...editForm, domainPurchaseDate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></div></div></div>
              <div className="border-t border-slate-200 pt-3"><h4 className="text-xs font-bold text-slate-800 mb-3">Important Dates</h4><div className="grid grid-cols-1 sm:grid-cols-2 gap-3"><div><label className="block text-xs font-semibold text-slate-700 mb-1">Date Deal Was Closed</label><input type="date" value={form.dealClosedDate} onChange={(e) => setForm({ ...form, dealClosedDate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></div><div><label className="block text-xs font-semibold text-slate-700 mb-1">Date Domain Was Bought</label><input type="date" value={form.domainPurchaseDate} onChange={(e) => setForm({ ...form, domainPurchaseDate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></div></div></div>
              <div className="border-t border-slate-200 pt-3">
                <h4 className="text-xs font-bold text-slate-800 mb-3">Customer Project Financials (₦)</h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div><label className="block text-xs font-semibold text-slate-700 mb-1">Agreed Project Amount</label><input type="number" min="0" value={editForm.agreedProjectAmount} onChange={(e) => setEditForm({ ...editForm, agreedProjectAmount: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></div>
                  <div><label className="block text-xs font-semibold text-slate-700 mb-1">Amount Already Paid</label><input type="number" min="0" value={editForm.amountPaid} onChange={(e) => setEditForm({ ...editForm, amountPaid: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></div>
                  <div><label className="block text-xs font-semibold text-slate-700 mb-1">Outstanding Balance (calculated)</label><input readOnly value={Math.max(0, Number(editForm.agreedProjectAmount || 0) - Number(editForm.amountPaid || 0))} className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600" /></div>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
                <textarea rows={3} value={editForm.notes} onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditingCustomer(null)} className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold">Cancel</button>
                <button type="submit" disabled={saving} className="px-5 py-2 rounded-lg bg-[#0144D8] text-white text-xs font-semibold">{saving ? 'Saving...' : 'Save Changes'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Register New Customer Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-base font-bold text-slate-900">Register New Customer</h3>
                <p className="text-xs text-slate-500">Customer ID & unique 10-digit Account Number are generated automatically.</p>
              </div>
              <button onClick={() => setShowAddModal(false)} className="p-2 rounded-lg text-slate-400 hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="mt-4 space-y-4">
              {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
                  <input
                    required
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Business Name *</label>
                  <input
                    required
                    value={form.businessName}
                    onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number *</label>
                  <input
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+234..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address *</label>
                  <input
                    required
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Business Category</label>
                  <input
                    value={form.businessCategory}
                    onChange={(e) => setForm({ ...form, businessCategory: e.target.value })}
                    placeholder="e.g. Retail, Logistics"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                {isAdmin && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Assigned Sales Rep</label>
                    <select
                      value={form.salesRepUid}
                      onChange={(e) => setForm({ ...form, salesRepUid: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                    >
                      {activeSalesReps.map((rep) => (
                        <option key={rep.uid} value={rep.uid}>
                          {rep.fullName} ({rep.staffCode})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Business Address *</label>
                <input
                  required
                  value={form.businessAddress}
                  onChange={(e) => setForm({ ...form, businessAddress: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="border-t border-slate-200 pt-3">
                <h4 className="text-xs font-bold text-slate-800 mb-3">Website / Service Details</h4>
                <div className="space-y-3">
                  <div><label className="block text-xs font-semibold text-slate-700 mb-1">Website URL</label><input type="url" placeholder="https://example.com" value={form.websiteUrl} onChange={(e) => setForm({ ...form, websiteUrl: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></div>
                  <div><label className="block text-xs font-semibold text-slate-700 mb-1">Service Type</label><select value={form.websiteType} onChange={(e) => setForm({ ...form, websiteType: e.target.value as '' | 'static' | 'automated' | 'school_management' | 'business_management' | 'cac_registration' | 'social_media_management' | 'social_media_boost' | 'other' })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"><option value="">Not specified</option><option value="static">Static Website</option><option value="automated">Fully Automated Website</option><option value="school_management">School Management System</option><option value="business_management">Business Management System</option><option value="cac_registration">CAC Registration</option><option value="social_media_management">Social Media Accounts Management</option><option value="social_media_boost">Social Media Account Boost</option><option value="other">Other (Specify)</option></select></div>
                  {form.websiteType === 'other' && <div><label className="block text-xs font-semibold text-slate-700 mb-1">Other Business / Service</label><input required value={form.otherService} onChange={(e) => setForm({ ...form, otherService: e.target.value })} placeholder="Enter the service provided" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></div>}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3"><div><label className="block text-xs font-semibold text-slate-700 mb-1">Date Deal Was Closed</label><input type="date" value={form.dealClosedDate} onChange={(e) => setForm({ ...form, dealClosedDate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></div><div><label className="block text-xs font-semibold text-slate-700 mb-1">Date Domain Was Bought</label><input type="date" value={form.domainPurchaseDate} onChange={(e) => setForm({ ...form, domainPurchaseDate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></div></div>
                </div>
              </div>
              <div className="border-t border-slate-200 pt-3">
                <h4 className="text-xs font-bold text-slate-800 mb-3">Customer Project Financials (₦)</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div><label className="block text-xs font-semibold text-slate-700 mb-1">Agreed Project Amount</label><input type="number" min="0" value={form.agreedProjectAmount} onChange={(e) => setForm({ ...form, agreedProjectAmount: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></div>
                  <div><label className="block text-xs font-semibold text-slate-700 mb-1">Amount Already Paid</label><input type="number" min="0" value={form.amountPaid} onChange={(e) => setForm({ ...form, amountPaid: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></div>
                  <p className="sm:col-span-2 text-xs text-slate-500">Outstanding balance is calculated automatically when you save.</p>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#0144D8] text-white text-xs font-semibold hover:bg-[#0133A6]"
                >
                  <Plus className="w-4 h-4" />
                  <span>{saving ? 'Registering...' : 'Save Customer'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
