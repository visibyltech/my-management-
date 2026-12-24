import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  collection,
  doc,
  onSnapshot,
  query,
  Unsubscribe,
  where,
  writeBatch,
  setDoc,
  updateDoc,
  deleteDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useAuth } from './AuthContext';
import {
  ActivityLog,
  AppNotification,
  Commission,
  CompanySettings,
  Customer,
  CustomerReferral,
  Expense,
  Invoice,
  InvoiceLineItem,
  Lead,
  SalesReport,
  OnboardingForm,
  Payment,
  Project,
  ProjectDeliverable,
  ProjectFinancial,
  ProjectStatus,
  StaffInvite,
  StaffMember,
  StaffPublic,
  StaffSalary,
  StaffRole,
  EmploymentStatus,
  UploadedAttachment,
} from '../types/visibyl';
import {
  DEFAULT_DEPARTMENTS,
  DEFAULT_SERVICES,
  generateCustomerAccountNumber,
  generateCustomerCode,
  generateExpenseCode,
  generateInvoiceNumber,
  generateOnboardingCode,
  generateProjectCode,
  generateReceiptNumber,
  generateStaffCode,
  makeDocId,
  todayISO,
} from '../utils/formatters';

export const DEFAULT_COMPANY_SETTINGS: CompanySettings = {
  companyName: 'VISIBYL Technologies',
  tagline: 'From unseen to unforgettable.',
  companyEmail: 'contact@visibyltechnologies.biz',
  companyPhone: '090 5597 7663 / 080 36 06 6798',
  companyAddress: 'Office 10, BS Plaza, Ologuneru Road, Eleyele, Ibadan',
  bankAccountName: 'Visibyl Technologies',
  bankName: 'Kuda Bank',
  bankAccountNumber: '3003411811',
  minimumPaymentAmount: 50000,
  commissionMode: 'percentage',
  defaultCommissionRate: 10,
  defaultFixedCommission: 25000,
  departments: DEFAULT_DEPARTMENTS,
  services: DEFAULT_SERVICES,
  updatedByUid: '',
  updatedAt: '',
};

interface DataContextValue {
  settings: CompanySettings;
  customers: Customer[];
  customerReferrals: CustomerReferral[];
  projects: Project[];
  projectFinancials: Map<string, ProjectFinancial>;
  onboardingForms: OnboardingForm[];
  invoices: Invoice[];
  payments: Payment[];
  commissions: Commission[];
  staffSalaries: StaffSalary[];
  expenses: Expense[];
  staffMembers: StaffMember[];
  staffPublic: StaffPublic[];
  staffInvites: StaffInvite[];
  notifications: AppNotification[];
  activityLogs: ActivityLog[];
  leads: Lead[];
  salesReports: SalesReport[];
  loadingData: boolean;

  // Actions
  createCustomer: (input: {
    fullName: string;
    businessName: string;
    phone: string;
    email: string;
    businessAddress: string;
    businessCategory?: string;
    websiteUrl?: string;
    websiteType?: 'static' | 'automated' | 'school_management' | 'business_management' | 'cac_registration' | 'social_media_management' | 'social_media_boost' | 'other' | '';
    otherService?: string;
    dealClosedDate?: string;
    domainPurchaseDate?: string;
    agreedProjectAmount?: number;
    amountPaid?: number;
    salesRepUid?: string;
    salesRepName?: string;
    notes?: string;
  }) => Promise<Customer>;
  updateCustomer: (customerId: string, updates: Partial<Customer>) => Promise<void>;
  deleteCustomer: (customerId: string) => Promise<void>;
  createCustomerReferral: (input: { customer: Customer; referredCustomerName: string; referredBusinessName?: string; serviceDescription: string; referralAmount: number; notes?: string }) => Promise<CustomerReferral>;
  recordCustomerReferralPayment: (referralId: string, paymentAmount: number, paymentReference: string) => Promise<void>;
  createLead: (input: Omit<Lead,'id'|'submittedByUid'|'submittedByName'|'status'|'adminNotes'|'createdAt'|'updatedAt'>) => Promise<Lead>;
  updateLead: (leadId: string, updates: { status: Lead['status']; adminNotes: string }) => Promise<void>;
  createSalesReport: (input: Omit<SalesReport,'id'|'submittedByUid'|'submittedByName'|'reviewStatus'|'adminFeedback'|'reviewedByUid'|'reviewedAt'|'createdAt'|'updatedAt'>) => Promise<SalesReport>;
  reviewSalesReport: (reportId: string, adminFeedback: string) => Promise<void>;

  createProject: (input: {
    title: string;
    serviceType: string;
    customer: Customer;
    salesRepUid: string;
    salesRepName: string;
    developerUid?: string;
    developerName?: string;
    agreedPrice: number;
    startDate: string;
    deadline: string;
    description?: string;
  }) => Promise<Project>;
  updateProjectAdmin: (projectId: string, updates: Partial<Project>, newAgreedPrice?: number) => Promise<void>;
  updateProjectDeveloper: (
    projectId: string,
    updates: {
      status: 'In Progress' | 'Under Review' | 'Awaiting Information';
      progressPercent: number;
      developerNotes: string;
      notifyReadyForReview?: boolean;
    }
  ) => Promise<void>;
  addProjectDeliverable: (
    projectId: string,
    input: { title: string; fileName: string; fileUrl: string; notes?: string }
  ) => Promise<void>;

  createOnboardingForm: (input: {
    customer?: Customer;
    servicePurchased: string;
    projectId?: string;
    developerUid?: string;
  }) => Promise<OnboardingForm>;
  submitOnboardingForm: (
    formId: string,
    payload: {
      fullName: string;
      businessName: string;
      phone: string;
      email: string;
      businessAddress: string;
      businessCategory: string;
      servicePurchased: string;
      businessDescription: string;
      requirementsDescription: string;
      serviceSpecificAnswers: Record<string, string>;
      logoUrl?: string;
      attachmentUrls?: UploadedAttachment[];
    }
  ) => Promise<void>;
  markOnboardingReviewed: (formId: string) => Promise<void>;

  createInvoice: (input: {
    customer: {
      id?: string;
      customerCode?: string;
      fullName: string;
      businessName: string;
      email: string;
      phone: string;
      businessAddress: string;
      salesRepUid?: string;
    };
    project?: Project;
    issueDate: string;
    dueDate: string;
    items: InvoiceLineItem[];
    amountPaid?: number;
    notes?: string;
  }) => Promise<Invoice>;
  updateInvoice: (invoiceId: string, input: { customer: { fullName: string; businessName: string; email: string; phone: string; businessAddress: string }; issueDate: string; dueDate: string; items: InvoiceLineItem[]; notes?: string }) => Promise<Invoice>;
  deleteInvoice: (invoiceId: string) => Promise<void>;

  recordPayment: (input: {
    project: Project;
    invoice?: Invoice;
    amount: number;
    paymentMethod: string;
    paymentDate: string;
    transactionReference: string;
    notes?: string;
  }) => Promise<Payment>;
  verifyPayment: (payment: Payment, decision: 'confirmed' | 'rejected') => Promise<void>;

  updateCommissionPayout: (
    commissionId: string,
    payoutStatus: 'approved' | 'paid',
    payoutReference?: string,
    paymentAmount?: number
  ) => Promise<void>;
  recordStaffSalaryPayment: (input: { staffUid: string; period: string; salaryAmount: number; paymentAmount: number; paymentReference: string }) => Promise<void>;

  createExpense: (input: {
    description: string;
    category: string;
    amount: number;
    expenseDate: string;
    paymentMethod: string;
    responsiblePerson: string;
    receiptUrl?: string;
    receiptName?: string;
  }) => Promise<Expense>;

  inviteStaff: (input: {
    fullName: string;
    email: string;
    phone?: string;
    department: string;
    position: string;
    role: Exclude<StaffRole, 'super_admin'>;
    additionalRoles?: StaffRole[];
    bankName?: string;
    bankAccountNumber?: string;
    bankAccountName?: string;
    joinedAt?: string;
  }) => Promise<StaffInvite>;
  updateStaffStatusAndRole: (
    uid: string,
    updates: {
      employmentStatus?: EmploymentStatus;
      role?: StaffRole;
      additionalRoles?: StaffRole[];
      department?: string;
      position?: string;
      commissionRateOverride?: number;
    }
  ) => Promise<void>;
  updateOwnStaffProfile: (updates: {
    fullName: string;
    phone: string;
    bankName: string;
    bankAccountNumber: string;
    bankAccountName: string;
  }) => Promise<void>;
  revokeStaffInvite: (inviteId: string) => Promise<void>;

  updateCompanySettings: (updates: CompanySettings) => Promise<void>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
}

const DataContext = createContext<DataContextValue | null>(null);

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    firebaseUser,
    staffProfile,
    authReady,
    isAdmin,
    isFinance,
    isSales,
    isDeveloper,
    isSupport,
    isActiveStaff,
    isSuperAdmin,
  } = useAuth();

  const [settings, setSettings] = useState<CompanySettings>(DEFAULT_COMPANY_SETTINGS);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customerReferrals, setCustomerReferrals] = useState<CustomerReferral[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectFinancials, setProjectFinancials] = useState<Map<string, ProjectFinancial>>(new Map());
  const [onboardingForms, setOnboardingForms] = useState<OnboardingForm[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [staffSalaries, setStaffSalaries] = useState<StaffSalary[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([]);
  const [staffPublic, setStaffPublic] = useState<StaffPublic[]>([]);
  const [staffInvites, setStaffInvites] = useState<StaffInvite[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [salesReports, setSalesReports] = useState<SalesReport[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  useEffect(() => {
    if (!authReady) return;
    if (!firebaseUser || !firebaseUser.emailVerified) {
      setCustomers([]);
      setCustomerReferrals([]);
      setProjects([]);
      setProjectFinancials(new Map());
      setOnboardingForms([]);
      setInvoices([]);
      setPayments([]);
      setCommissions([]);
      setStaffSalaries([]);
      setExpenses([]);
      setStaffMembers([]);
      setStaffPublic([]);
      setStaffInvites([]);
      setNotifications([]);
      setActivityLogs([]);
      setLeads([]);
      setSalesReports([]);
      setLoadingData(false);
      return;
    }

    setLoadingData(true);
    const unsubs: Unsubscribe[] = [];
    const uid = firebaseUser.uid;
    const emailLower = (firebaseUser.email || '').toLowerCase().trim();

    // 1. Company Settings (all authenticated users need bank instructions on invoices/forms)
    unsubs.push(
      onSnapshot(
        doc(db, 'settings', 'company'),
        (snap) => {
          if (snap.exists()) {
            setSettings(snap.data() as CompanySettings);
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, 'settings/company')
      )
    );

    if (!isActiveStaff) {
      // Customer-only portal access: strictly scoped by their verified email
      unsubs.push(
        onSnapshot(
          query(collection(db, 'customers'), where('email', '==', emailLower)),
          (snap) => setCustomers(snap.docs.map((d) => d.data() as Customer)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'customers')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'onboardingForms'), where('customerEmail', '==', emailLower)),
          (snap) => setOnboardingForms(snap.docs.map((d) => d.data() as OnboardingForm)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'onboardingForms')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'invoices'), where('customerEmail', '==', emailLower)),
          (snap) => setInvoices(snap.docs.map((d) => d.data() as Invoice)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'invoices')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'payments'), where('customerEmail', '==', emailLower)),
          (snap) => setPayments(snap.docs.map((d) => d.data() as Payment)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'payments')
        )
      );
      setLoadingData(false);
      return () => unsubs.forEach((u) => u());
    }

    // Active Staff Subscriptions (Role-Enforced)
    unsubs.push(
      onSnapshot(
        collection(db, 'staffPublic'),
        (snap) => setStaffPublic(snap.docs.map((d) => d.data() as StaffPublic)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'staffPublic')
      )
    );

    if (isSuperAdmin || isSales) {
      const leadsQuery = isSuperAdmin ? collection(db, 'leads') : query(collection(db, 'leads'), where('submittedByUid', '==', uid));
      unsubs.push(onSnapshot(leadsQuery, (snap) => setLeads(snap.docs.map((d) => d.data() as Lead).sort((a,b) => b.createdAt.localeCompare(a.createdAt))), (err) => handleFirestoreError(err, OperationType.LIST, 'leads')));
      const reportsQuery = isSuperAdmin ? collection(db, 'salesReports') : query(collection(db, 'salesReports'), where('submittedByUid', '==', uid));
      unsubs.push(onSnapshot(reportsQuery, (snap) => setSalesReports(snap.docs.map((d) => d.data() as SalesReport).sort((a,b) => b.createdAt.localeCompare(a.createdAt))), (err) => handleFirestoreError(err, OperationType.LIST, 'salesReports')));
    }

    // Notifications
    const notifQuery = isAdmin
      ? collection(db, 'notifications')
      : query(collection(db, 'notifications'), where('targetRole', '==', 'staff'));
    unsubs.push(
      onSnapshot(
        notifQuery,
        (snap) => {
          const list = snap.docs
            .map((d) => d.data() as AppNotification)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          setNotifications(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
      )
    );

    // Projects & Onboarding Forms
    if (isDeveloper && !isAdmin && !isFinance && !isSales && !isSupport) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'projects'), where('developerUid', '==', uid)),
          (snap) => setProjects(snap.docs.map((d) => d.data() as Project)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'projects')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'onboardingForms'), where('developerUid', '==', uid)),
          (snap) => setOnboardingForms(snap.docs.map((d) => d.data() as OnboardingForm)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'onboardingForms')
        )
      );
      setLoadingData(false);
      return () => unsubs.forEach((u) => u());
    }

    // Non-Developer Staff (Admin, Finance, Sales, Support)
    const custQ =
      isAdmin || isFinance || isSupport
        ? collection(db, 'customers')
        : query(collection(db, 'customers'), where('salesRepUid', '==', uid));
    unsubs.push(
      onSnapshot(
        custQ,
        (snap) =>
          setCustomers(
            snap.docs
              .map((d) => d.data() as Customer)
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          ),
        (err) => handleFirestoreError(err, OperationType.LIST, 'customers')
      )
    );


    const referralQuery = isAdmin || isFinance || isSupport
      ? collection(db, 'customerReferrals')
      : query(collection(db, 'customerReferrals'), where('salesRepUid', '==', uid));
    unsubs.push(onSnapshot(
      referralQuery,
      (snap) => setCustomerReferrals(snap.docs.map((d) => d.data() as CustomerReferral).sort((a, b) => b.createdAt.localeCompare(a.createdAt))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'customerReferrals')
    ));

    const projQ =
      isAdmin || isFinance || isSupport
        ? collection(db, 'projects')
        : query(collection(db, 'projects'), where('salesRepUid', '==', uid));
    unsubs.push(
      onSnapshot(
        projQ,
        (snap) =>
          setProjects(
            snap.docs
              .map((d) => d.data() as Project)
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          ),
        (err) => handleFirestoreError(err, OperationType.LIST, 'projects')
      )
    );

    const onbQ =
      isAdmin || isSupport
        ? collection(db, 'onboardingForms')
        : query(collection(db, 'onboardingForms'), where('salesRepUid', '==', uid));
    unsubs.push(
      onSnapshot(
        onbQ,
        (snap) =>
          setOnboardingForms(
            snap.docs
              .map((d) => d.data() as OnboardingForm)
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          ),
        (err) => handleFirestoreError(err, OperationType.LIST, 'onboardingForms')
      )
    );

    if (isAdmin || isFinance || isSales) {
      const finQ =
        isAdmin || isFinance
          ? collection(db, 'projectFinancials')
          : query(collection(db, 'projectFinancials'), where('salesRepUid', '==', uid));
      unsubs.push(
        onSnapshot(
          finQ,
          (snap) => {
            const m = new Map<string, ProjectFinancial>();
            snap.docs.forEach((d) => {
              const data = d.data() as ProjectFinancial;
              m.set(data.projectId, data);
            });
            setProjectFinancials(m);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'projectFinancials')
        )
      );

      const invQ =
        isAdmin || isFinance
          ? collection(db, 'invoices')
          : query(collection(db, 'invoices'), where('salesRepUid', '==', uid));
      unsubs.push(
        onSnapshot(
          invQ,
          (snap) =>
            setInvoices(
              snap.docs
                .map((d) => d.data() as Invoice)
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            ),
          (err) => handleFirestoreError(err, OperationType.LIST, 'invoices')
        )
      );

      const payQ =
        isAdmin || isFinance
          ? collection(db, 'payments')
          : query(collection(db, 'payments'), where('salesRepUid', '==', uid));
      unsubs.push(
        onSnapshot(
          payQ,
          (snap) =>
            setPayments(
              snap.docs
                .map((d) => d.data() as Payment)
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            ),
          (err) => handleFirestoreError(err, OperationType.LIST, 'payments')
        )
      );

      const commQ =
        isSuperAdmin
          ? collection(db, 'commissions')
          : query(collection(db, 'commissions'), where('salesRepUid', '==', uid));
      unsubs.push(
        onSnapshot(
          commQ,
          (snap) =>
            setCommissions(
              snap.docs
                .map((d) => d.data() as Commission)
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            ),
          (err) => handleFirestoreError(err, OperationType.LIST, 'commissions')
        )
      );
    }

    if (isAdmin || isFinance) {
      unsubs.push(
        onSnapshot(
          collection(db, 'expenses'),
          (snap) =>
            setExpenses(
              snap.docs
                .map((d) => d.data() as Expense)
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            ),
          (err) => handleFirestoreError(err, OperationType.LIST, 'expenses')
        )
      );

      unsubs.push(
        onSnapshot(
          collection(db, 'staff'),
          (snap) => setStaffMembers(snap.docs.map((d) => d.data() as StaffMember)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'staff')
        )
      );
    }

    if (isSuperAdmin || isActiveStaff) {
      const salaryQuery = isSuperAdmin ? collection(db, 'staffSalaries') : query(collection(db, 'staffSalaries'), where('staffUid', '==', uid));
      unsubs.push(
        onSnapshot(
          salaryQuery,
          (snap) => setStaffSalaries(snap.docs.map((d) => d.data() as StaffSalary).sort((a, b) => b.period.localeCompare(a.period))),
          (err) => handleFirestoreError(err, OperationType.LIST, 'staffSalaries')
        )
      );
    }

    if (isSuperAdmin) {
      unsubs.push(
        onSnapshot(
          collection(db, 'staffInvites'),
          (snap) => setStaffInvites(snap.docs.map((d) => d.data() as StaffInvite)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'staffInvites')
        )
      );
    }

    if (isAdmin) {
      unsubs.push(
        onSnapshot(
          collection(db, 'activityLogs'),
          (snap) =>
            setActivityLogs(
              snap.docs
                .map((d) => d.data() as ActivityLog)
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            ),
          (err) => handleFirestoreError(err, OperationType.LIST, 'activityLogs')
        )
      );
    }

    setLoadingData(false);
    return () => unsubs.forEach((u) => u());
  }, [authReady, firebaseUser, isActiveStaff, isAdmin, isFinance, isSales, isDeveloper, isSupport, isSuperAdmin]);

  const actorUid = firebaseUser?.uid || '';
  const actorName = staffProfile?.fullName || firebaseUser?.displayName || firebaseUser?.email || 'User';
  const actorRole = isSuperAdmin ? 'super_admin' : staffProfile?.role || 'customer';

  const appendLogAndNotif = (
    batch: ReturnType<typeof writeBatch>,
    log: Omit<ActivityLog, 'id' | 'actorUid' | 'actorName' | 'actorRole' | 'createdAt'>,
    notif?: Omit<AppNotification, 'id' | 'isRead' | 'createdByUid' | 'createdAt'>
  ) => {
    const now = new Date().toISOString();
    const logId = makeDocId('LOG');
    batch.set(doc(db, 'activityLogs', logId), {
      id: logId,
      actorUid,
      actorName,
      actorRole,
      ...log,
      createdAt: now,
    });
    if (notif) {
      const notifId = makeDocId('NTF');
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        ...notif,
        isRead: false,
        createdByUid: actorUid,
        createdAt: now,
      });
    }
  };


  // Backfill commission for historical closed deals and keep one deal-based commission per customer.
  useEffect(() => {
    if ((!isSuperAdmin && !isSales) || loadingData || customers.length === 0) return;
    const now = new Date().toISOString();
    const batch = writeBatch(db);
    let writes = 0;
    customers.forEach((customer) => {
      const dealAmount = Math.max(0, Number(customer.agreedProjectAmount || 0));
      if (!customer.salesRepUid || dealAmount <= 0 || (!isSuperAdmin && customer.salesRepUid !== actorUid)) return;
      const staff = staffMembers.find((item) => item.uid === customer.salesRepUid) || (staffProfile?.uid === customer.salesRepUid ? staffProfile : undefined);
      const publicStaff = staffPublic.find((item) => item.uid === customer.salesRepUid);
      const roles = [staff?.role, ...(staff?.additionalRoles || []), publicStaff?.role, ...(publicStaff?.additionalRoles || [])];
      if (!roles.includes('sales')) return;
      const rate = typeof staff?.commissionRateOverride === 'number' ? staff.commissionRateOverride : (settings.defaultCommissionRate || 10);
      if (rate <= 0) return;
      const existingForDeal = commissions.filter((item) => item.customerId === customer.id && (item.projectId === customer.id || item.dealId === customer.id || item.id === `COM-DEAL-${customer.id}`));
      if (existingForDeal.some((item) => item.id === `COM-DEAL-${customer.id}`)) return;
      const alreadyEarned = existingForDeal.reduce((sum, item) => sum + Number(item.commissionAmount || 0), 0);
      const targetCommission = Math.round((dealAmount * rate) / 100);
      const remainingCommission = Math.max(0, targetCommission - alreadyEarned);
      if (remainingCommission <= 0) return;
      const commissionId = `COM-DEAL-${customer.id}`;
      const commission: Commission = {
        id: commissionId, salesRepUid: customer.salesRepUid,
        salesRepName: staff?.fullName || publicStaff?.fullName || customer.salesRepName || 'Sales Representative',
        customerId: customer.id, customerName: customer.businessName,
        projectId: customer.id, projectCode: customer.customerCode,
        paymentId: `DEAL-${customer.id}`, dealId: customer.id,
        confirmedPaymentAmount: dealAmount - (alreadyEarned * 100 / rate),
        commissionType: 'percentage', commissionRate: rate,
        commissionAmount: remainingCommission, payoutStatus: 'unpaid',
        createdAt: now, updatedAt: now,
      };
      batch.set(doc(db, 'commissions', commissionId), commission);
      writes += 1;
    });
    if (writes > 0) void batch.commit().catch((error) => console.error('Historical deal commission sync failed:', error));
  }, [isSuperAdmin, isSales, actorUid, staffProfile, loadingData, customers, commissions, staffMembers, staffPublic, settings.defaultCommissionRate]);

  const createLead: DataContextValue['createLead'] = async (input) => {
    if (!isSales && !isSuperAdmin) throw new Error('Only Sales staff can submit leads.');
    const now = new Date().toISOString(); const id = makeDocId('LED');
    const lead: Lead = { id, fullName: input.fullName.trim(), businessName: input.businessName.trim(), phone: input.phone.trim(), email: input.email.trim().toLowerCase(), businessType: input.businessType.trim(), serviceInterest: input.serviceInterest.trim(), notes: input.notes.trim(), submittedByUid: actorUid, submittedByName: actorName, status: 'New', adminNotes: '', createdAt: now, updatedAt: now };
    try { const batch = writeBatch(db); batch.set(doc(db, 'leads', id), lead); await batch.commit(); return lead; }
    catch (error) { handleFirestoreError(error, OperationType.CREATE, 'leads/' + id); }
  };

  const updateLead: DataContextValue['updateLead'] = async (leadId, updates) => {
    if (!isSuperAdmin) throw new Error('Only the Super Admin can manage leads.');
    try { await updateDoc(doc(db, 'leads', leadId), { status: updates.status, adminNotes: updates.adminNotes.trim(), updatedAt: new Date().toISOString() }); }
    catch (error) { handleFirestoreError(error, OperationType.UPDATE, 'leads/' + leadId); }
  };

  const createSalesReport: DataContextValue['createSalesReport'] = async (input) => {
    if (!isSales) throw new Error('Only Sales staff can submit weekly sales reports.');
    const now = new Date().toISOString(); const id = makeDocId('SREP');
    const report: SalesReport = { id, ...input, submittedByUid: actorUid, submittedByName: actorName, reviewStatus: 'submitted', adminFeedback: '', createdAt: now, updatedAt: now };
    try { const batch = writeBatch(db); batch.set(doc(db, 'salesReports', id), report); await batch.commit(); return report; }
    catch (error) { handleFirestoreError(error, OperationType.CREATE, 'salesReports/' + id); }
  };

  const reviewSalesReport: DataContextValue['reviewSalesReport'] = async (reportId, adminFeedback) => {
    if (!isSuperAdmin) throw new Error('Only the Super Admin can review sales reports.');
    const now = new Date().toISOString();
    try { await updateDoc(doc(db, 'salesReports', reportId), { reviewStatus: 'reviewed', adminFeedback: adminFeedback.trim(), reviewedByUid: actorUid, reviewedAt: now, updatedAt: now }); }
    catch (error) { handleFirestoreError(error, OperationType.UPDATE, 'salesReports/' + reportId); }
  };

  const createCustomer: DataContextValue['createCustomer'] = async (input) => {
    const now = new Date().toISOString();
    const id = makeDocId('CUS');
    const customer: Customer = {
      id,
      customerCode: generateCustomerCode(),
      accountNumber: generateCustomerAccountNumber(),
      fullName: input.fullName.trim(),
      businessName: input.businessName.trim(),
      phone: input.phone.trim(),
      email: input.email.toLowerCase().trim(),
      businessAddress: input.businessAddress.trim(),
      businessCategory: input.businessCategory?.trim() || '',
      websiteUrl: input.websiteUrl?.trim() || '',
      websiteType: input.websiteType || '',
      otherService: input.otherService?.trim() || '',
      dealClosedDate: input.dealClosedDate || '',
      domainPurchaseDate: input.domainPurchaseDate || '',
      agreedProjectAmount: Math.max(0, Number(input.agreedProjectAmount || 0)),
      amountPaid: Math.max(0, Number(input.amountPaid || 0)),
      outstandingBalance: Math.max(0, Number(input.agreedProjectAmount || 0) - Number(input.amountPaid || 0)),
      registrationDate: todayISO(),
      salesRepUid: input.salesRepUid || actorUid,
      salesRepName: input.salesRepName || actorName,
      notes: input.notes?.trim() || '',
      createdByUid: actorUid,
      createdAt: now,
      updatedAt: now,
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'customers', id), customer);
      appendLogAndNotif(
        batch,
        {
          action: 'created',
          entityType: 'customer',
          entityId: id,
          summary: `Registered customer ${customer.businessName} (${customer.customerCode} · Acct ${customer.accountNumber})`,
        },
        {
          targetRole: 'admins',
          type: 'new_customer',
          title: 'New Customer Registered',
          message: `${customer.businessName} (${customer.customerCode}) was registered by ${actorName}.`,
          entityType: 'customer',
          entityId: id,
        }
      );
      await batch.commit();
      return customer;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `customers/${id}`);
    }
  };

  const updateCustomer: DataContextValue['updateCustomer'] = async (customerId, updates) => {
    const existing = customers.find((c) => c.id === customerId);
    if (!existing) throw new Error('Customer not found.');
    if ((updates.salesRepUid !== undefined || updates.salesRepName !== undefined) && !isSuperAdmin) throw new Error('Only Super Admin can reassign deal ownership.');
    const now = new Date().toISOString();
    const merged: Customer = {
      ...existing,
      ...updates,
      agreedProjectAmount: Math.max(0, Number(updates.agreedProjectAmount ?? existing.agreedProjectAmount ?? 0)),
      amountPaid: Math.max(0, Number(updates.amountPaid ?? existing.amountPaid ?? 0)),
      outstandingBalance: Math.max(0, Number(updates.agreedProjectAmount ?? existing.agreedProjectAmount ?? 0) - Number(updates.amountPaid ?? existing.amountPaid ?? 0)),
      email: (updates.email ?? existing.email).toLowerCase().trim(),
      updatedAt: now,
    };
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'customers', customerId), merged);
      appendLogAndNotif(batch, {
        action: 'updated',
        entityType: 'customer',
        entityId: customerId,
        summary: `Updated customer record ${merged.businessName} (${merged.customerCode})`,
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `customers/${customerId}`);
    }
  };

  const deleteCustomer: DataContextValue['deleteCustomer'] = async (customerId) => {
    if (!isSuperAdmin) throw new Error('Only Super Admin can delete customers.');
    const existing = customers.find((customer) => customer.id === customerId);
    if (!existing) throw new Error('Customer not found. Refresh and try again.');
    try {
      await deleteDoc(doc(db, 'customers', customerId));
      const logBatch = writeBatch(db);
      appendLogAndNotif(logBatch, { action: 'deleted', entityType: 'customer', entityId: customerId, summary: `Deleted customer record ${existing.businessName} (${existing.customerCode}). Linked financial and project records were retained for audit history.` });
      await logBatch.commit();
    } catch (error) { handleFirestoreError(error, OperationType.DELETE, `customers/${customerId}`); }
  };


  const createCustomerReferral: DataContextValue['createCustomerReferral'] = async (input) => {
    if (!isAdmin && (!isSales || input.customer.salesRepUid !== actorUid)) throw new Error('You are not allowed to add a referral to this customer.');
    const referralAmount = Number(input.referralAmount);
    if (!input.referredCustomerName.trim() || !input.serviceDescription.trim() || !Number.isFinite(referralAmount) || referralAmount <= 0) throw new Error('Enter the referred customer, service and a valid referral amount.');
    const now = new Date().toISOString();
    const id = makeDocId('REF');
    const referral: CustomerReferral = {
      id, customerId: input.customer.id, customerCode: input.customer.customerCode,
      customerName: input.customer.businessName || input.customer.fullName,
      salesRepUid: input.customer.salesRepUid,
      referredCustomerName: input.referredCustomerName.trim(),
      referredBusinessName: input.referredBusinessName?.trim() || '',
      serviceDescription: input.serviceDescription.trim(), referralAmount,
      amountPaid: 0, paymentStatus: 'unpaid', notes: input.notes?.trim() || '',
      createdByUid: actorUid, createdAt: now, updatedAt: now,
    };
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'customerReferrals', id), referral);
      appendLogAndNotif(batch, { action: 'created', entityType: 'customer_referral', entityId: id, summary: `Recorded referral reward of ₦${referralAmount.toLocaleString('en-NG')} for ${referral.customerName} from ${referral.referredCustomerName}.` });
      await batch.commit();
      return referral;
    } catch (error) { handleFirestoreError(error, OperationType.CREATE, `customerReferrals/${id}`); }
  };

  const recordCustomerReferralPayment: DataContextValue['recordCustomerReferralPayment'] = async (referralId, paymentAmount, paymentReference) => {
    if (!isSuperAdmin) throw new Error('Only Super Admin can record referral reward payments.');
    const existing = customerReferrals.find((item) => item.id === referralId);
    if (!existing) throw new Error('Referral record not found.');
    const amount = Number(paymentAmount);
    const previousPaid = Number(existing.amountPaid || 0);
    if (!Number.isFinite(amount) || amount <= 0 || previousPaid + amount > existing.referralAmount) throw new Error('Enter a valid payment not exceeding the outstanding referral reward.');
    if (!paymentReference.trim()) throw new Error('Enter the payment reference.');
    const now = new Date().toISOString();
    const nextPaid = previousPaid + amount;
    const updated: CustomerReferral = { ...existing, amountPaid: nextPaid, paymentStatus: nextPaid >= existing.referralAmount ? 'paid' : 'partially_paid', paymentReference: paymentReference.trim(), paidAt: nextPaid >= existing.referralAmount ? now : existing.paidAt || '', updatedAt: now };
    const expenseId = makeDocId('EXP');
    const expense: Expense = { id: expenseId, expenseCode: generateExpenseCode(), description: `Customer referral reward — ${existing.customerName} — ${existing.referredCustomerName}`, category: 'Customer Referral Reward', amount, expenseDate: todayISO(), paymentMethod: 'Bank Transfer', responsiblePerson: existing.customerName, receiptUrl: '', receiptName: '', recordedByUid: actorUid, recordedByName: actorName, createdAt: now, updatedAt: now };
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'customerReferrals', referralId), updated);
      batch.set(doc(db, 'expenses', expenseId), expense);
      appendLogAndNotif(batch, { action: 'paid', entityType: 'customer_referral', entityId: referralId, summary: `Paid ₦${amount.toLocaleString('en-NG')} referral reward to ${existing.customerName}. Total paid: ₦${nextPaid.toLocaleString('en-NG')} of ₦${existing.referralAmount.toLocaleString('en-NG')}.` });
      await batch.commit();
    } catch (error) { handleFirestoreError(error, OperationType.WRITE, `customerReferrals/${referralId}`); }
  };

  const createProject: DataContextValue['createProject'] = async (input) => {
    const now = new Date().toISOString();
    const id = makeDocId('PRJ');
    const projectCode = generateProjectCode();
    const project: Project = {
      id,
      projectCode,
      title: input.title.trim(),
      serviceType: input.serviceType,
      customerId: input.customer.id,
      customerCode: input.customer.customerCode,
      customerName: input.customer.fullName,
      customerBusinessName: input.customer.businessName,
      salesRepUid: input.salesRepUid,
      salesRepName: input.salesRepName,
      developerUid: input.developerUid || '',
      developerName: input.developerName || '',
      status: 'Pending',
      progressPercent: 0,
      startDate: input.startDate,
      deadline: input.deadline,
      description: input.description?.trim() || '',
      developerNotes: '',
      createdByUid: actorUid,
      createdAt: now,
      updatedAt: now,
    };

    const financial: ProjectFinancial = {
      projectId: id,
      customerId: input.customer.id,
      customerEmail: input.customer.email.toLowerCase().trim(),
      salesRepUid: input.salesRepUid,
      agreedPrice: Number(input.agreedPrice),
      totalPaid: 0,
      outstandingBalance: Number(input.agreedPrice),
      paymentStatus: input.agreedPrice > 0 ? 'Unpaid' : 'Fully Paid',
      updatedAt: now,
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'projects', id), project);
      batch.set(doc(db, 'projectFinancials', id), financial);
      if (isSuperAdmin && Number(input.agreedPrice) > 0) {
        const assignedStaff = staffMembers.find((staff) => staff.uid === input.salesRepUid);
        const assignedPublic = staffPublic.find((staff) => staff.uid === input.salesRepUid);
        const assignedRoles = [assignedStaff?.role, ...(assignedStaff?.additionalRoles || []), assignedPublic?.role, ...(assignedPublic?.additionalRoles || [])];
        const commissionRate = typeof assignedStaff?.commissionRateOverride === 'number' ? assignedStaff.commissionRateOverride : settings.defaultCommissionRate;
        if (assignedRoles.includes('sales') && commissionRate > 0) {
          const commissionId = `COM-PROJ-${id}`;
          const projectCommission: Commission = {
            id: commissionId, salesRepUid: input.salesRepUid,
            salesRepName: input.salesRepName, customerId: input.customer.id,
            customerName: input.customer.businessName, projectId: id,
            projectCode, paymentId: `DEAL-${id}`, dealId: id,
            confirmedPaymentAmount: Number(input.agreedPrice),
            commissionType: 'percentage', commissionRate,
            commissionAmount: Math.round(Number(input.agreedPrice) * commissionRate / 100),
            payoutStatus: 'unpaid', createdAt: now, updatedAt: now,
          };
          batch.set(doc(db, 'commissions', commissionId), projectCommission);
        }
      }
      if (input.customer.paidInFull) batch.set(doc(db, 'customers', input.customer.id), { ...input.customer, paidInFull: false, paidInFullAt: '', paidInFullByUid: '', updatedAt: now });
      appendLogAndNotif(
        batch,
        {
          action: 'created',
          entityType: 'project',
          entityId: id,
          summary: `Created project ${project.title} (${projectCode}) for ${input.customer?.businessName || 'new prospect'}`,
        },
        {
          targetRole: input.developerUid ? 'staff' : 'admins',
          targetUid: input.developerUid || undefined,
          type: 'project_update',
          title: 'New Project Created',
          message: `${project.title} (${project.serviceType}) assigned for ${input.customer.businessName}.`,
          entityType: 'project',
          entityId: id,
        }
      );
      await batch.commit();
      return project;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `projects/${id}`);
    }
  };

  const updateProjectAdmin: DataContextValue['updateProjectAdmin'] = async (
    projectId,
    updates,
    newAgreedPrice
  ) => {
    const existing = projects.find((p) => p.id === projectId);
    if (!existing) throw new Error('Project not found.');
    const now = new Date().toISOString();
    const updated: Project = { ...existing, ...updates, updatedAt: now };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'projects', projectId), updated);

      if (typeof newAgreedPrice === 'number') {
        const fin = projectFinancials.get(projectId);
        if (fin) {
          const outstanding = Math.max(0, newAgreedPrice - fin.totalPaid);
          const paymentStatus: ProjectFinancial['paymentStatus'] =
            outstanding <= 0 ? 'Fully Paid' : fin.totalPaid > 0 ? 'Partially Paid' : 'Unpaid';
          batch.set(doc(db, 'projectFinancials', projectId), {
            ...fin,
            agreedPrice: newAgreedPrice,
            outstandingBalance: outstanding,
            paymentStatus,
            updatedAt: now,
          });
        }
      }

      appendLogAndNotif(
        batch,
        {
          action: 'updated',
          entityType: 'project',
          entityId: projectId,
          summary: `Updated project ${updated.projectCode} (${updated.status}, ${updated.progressPercent}%)`,
        },
        {
          targetRole: 'staff',
          targetUid: updated.developerUid || undefined,
          type: 'project_update',
          title: 'Project Updated',
          message: `${updated.title} (${updated.projectCode}) status is now ${updated.status}.`,
          entityType: 'project',
          entityId: projectId,
        }
      );
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `projects/${projectId}`);
    }
  };

  const updateProjectDeveloper: DataContextValue['updateProjectDeveloper'] = async (
    projectId,
    updates
  ) => {
    const existing = projects.find((p) => p.id === projectId);
    if (!existing) throw new Error('Project not found.');
    const now = new Date().toISOString();
    const updated: Project = {
      ...existing,
      status: updates.status,
      progressPercent: updates.progressPercent,
      developerNotes: updates.developerNotes,
      readyForReviewAt: updates.notifyReadyForReview ? now : existing.readyForReviewAt || '',
      updatedAt: now,
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'projects', projectId), updated);
      appendLogAndNotif(
        batch,
        {
          action: 'updated',
          entityType: 'project',
          entityId: projectId,
          summary: `Developer ${actorName} updated ${updated.projectCode} to ${updated.status} (${updated.progressPercent}%)`,
        },
        {
          targetRole: 'admins',
          type: 'project_update',
          title: updates.notifyReadyForReview ? 'Project Ready for Admin Review' : 'Developer Progress Update',
          message: `${actorName} marked ${updated.title} (${updated.projectCode}) as ${updated.status} (${updated.progressPercent}%).`,
          entityType: 'project',
          entityId: projectId,
        }
      );
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `projects/${projectId}`);
    }
  };

  const addProjectDeliverable: DataContextValue['addProjectDeliverable'] = async (
    projectId,
    input
  ) => {
    const id = makeDocId('DLV');
    const now = new Date().toISOString();
    const deliverable: ProjectDeliverable = {
      id,
      projectId,
      title: input.title.trim(),
      fileName: input.fileName,
      fileUrl: input.fileUrl,
      notes: input.notes?.trim() || '',
      uploadedByUid: actorUid,
      uploadedByName: actorName,
      createdAt: now,
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'projects', projectId, 'deliverables', id), deliverable);
      appendLogAndNotif(
        batch,
        {
          action: 'created',
          entityType: 'deliverable',
          entityId: id,
          summary: `Uploaded deliverable "${deliverable.title}" on project ${projectId}`,
        },
        {
          targetRole: 'admins',
          type: 'project_update',
          title: 'Project Deliverable Uploaded',
          message: `${actorName} uploaded "${deliverable.title}" for review.`,
          entityType: 'project',
          entityId: projectId,
        }
      );
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `projects/${projectId}/deliverables/${id}`);
    }
  };

  const createOnboardingForm: DataContextValue['createOnboardingForm'] = async (input) => {
    const now = new Date().toISOString();
    const id = makeDocId('ONB');
    const form: OnboardingForm = {
      id,
      formCode: generateOnboardingCode(),
      prospectForm: !input.customer,
      customerId: input.customer?.id || '',
      customerCode: input.customer?.customerCode || '',
      customerEmail: (input.customer?.email || '').toLowerCase().trim(),
      projectId: input.projectId || '',
      salesRepUid: input.customer?.salesRepUid || actorUid,
      developerUid: input.developerUid || '',
      status: 'Pending',
      fullName: input.customer?.fullName || '',
      businessName: input.customer?.businessName || '',
      phone: input.customer?.phone || '',
      email: input.customer?.email || '',
      businessAddress: input.customer?.businessAddress || '',
      businessCategory: input.customer?.businessCategory || '',
      servicePurchased: input.servicePurchased,
      businessDescription: '',
      requirementsDescription: '',
      serviceSpecificAnswers: {},
      logoUrl: '',
      attachmentUrls: [],
      createdByUid: actorUid,
      createdAt: now,
      updatedAt: now,
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'onboardingForms', id), form);
      appendLogAndNotif(batch, {
        action: 'created',
        entityType: 'onboardingForm',
        entityId: id,
        summary: `Generated onboarding form ${form.formCode} for ${input.customer?.businessName || 'new prospect'}`,
      });
      await batch.commit();
      return form;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `onboardingForms/${id}`);
    }
  };

  const submitOnboardingForm: DataContextValue['submitOnboardingForm'] = async (formId, payload) => {
    const existing = onboardingForms.find((f) => f.id === formId);
    if (!existing) throw new Error('Onboarding form not found.');
    const now = new Date().toISOString();
    const updated: OnboardingForm = {
      ...existing,
      ...payload,
      status: 'Submitted',
      submittedByUid: actorUid,
      submittedAt: now,
      updatedAt: now,
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'onboardingForms', formId), updated);
      appendLogAndNotif(
        batch,
        {
          action: 'submitted',
          entityType: 'onboardingForm',
          entityId: formId,
          summary: `Customer submitted onboarding form ${existing.formCode} (${payload.businessName})`,
        },
        {
          targetRole: 'admins',
          type: 'form_submitted',
          title: 'Customer Onboarding Form Submitted',
          message: `${payload.businessName} completed onboarding form ${existing.formCode} for ${payload.servicePurchased}.`,
          entityType: 'onboardingForm',
          entityId: formId,
        }
      );
      await batch.commit();
      if (firebaseUser) {
        try {
          const idToken = await firebaseUser.getIdToken();
          const response = await fetch('/api/send-notification', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
            body: JSON.stringify({
              event: 'customer_onboarding_submitted',
              customerName: payload.fullName || existing.fullName || '',
              customerEmail: existing.customerEmail,
              businessName: payload.businessName || existing.businessName || '',
              servicePurchased: payload.servicePurchased || existing.servicePurchased,
              formCode: existing.formCode,
            }),
          });
          if (!response.ok) console.warn('Onboarding was submitted, but its email notification failed:', await response.json().catch(() => ({})));
        } catch (emailError) {
          console.warn('Onboarding was submitted, but its email notification could not be sent:', emailError);
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `onboardingForms/${formId}`);
    }
  };

  const markOnboardingReviewed: DataContextValue['markOnboardingReviewed'] = async (formId) => {
    const existing = onboardingForms.find((f) => f.id === formId);
    if (!existing) return;
    const now = new Date().toISOString();
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'onboardingForms', formId), {
        ...existing,
        status: 'Reviewed',
        updatedAt: now,
      });
      appendLogAndNotif(batch, {
        action: 'updated',
        entityType: 'onboardingForm',
        entityId: formId,
        summary: `Marked onboarding form ${existing.formCode} as Reviewed`,
      });
      await batch.commit();
      if (firebaseUser && existing.customerEmail) {
        try {
          const idToken = await firebaseUser.getIdToken();
          const response = await fetch('/api/send-notification', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
            body: JSON.stringify({
              event: 'customer_onboarding_reviewed',
              customerName: existing.fullName || '',
              customerEmail: existing.customerEmail,
              businessName: existing.businessName || '',
              formCode: existing.formCode,
            }),
          });
          if (!response.ok) console.warn('Onboarding review was saved, but the customer email failed:', await response.json().catch(() => ({})));
        } catch (emailError) {
          console.warn('Onboarding review was saved, but the customer email could not be sent:', emailError);
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `onboardingForms/${formId}`);
    }
  };

  const createInvoice: DataContextValue['createInvoice'] = async (input) => {
    const now = new Date().toISOString();
    const id = makeDocId('INV');
    const totalAmount = input.items.reduce((sum, item) => sum + Number(item.total || 0), 0);
    const amountPaid = Math.max(0, Number(input.amountPaid || 0));
    const outstandingBalance = Math.max(0, totalAmount - amountPaid);
    const status: Invoice['status'] =
      outstandingBalance <= 0
        ? 'Paid'
        : amountPaid > 0
          ? 'Partially Paid'
          : input.dueDate < todayISO()
            ? 'Overdue'
            : 'Unpaid';

    const invoice: Invoice = {
      id,
      invoiceNumber: generateInvoiceNumber(),
      customerId: input.customer.id || '',
      customerCode: input.customer.customerCode || '',
      customerName: input.customer.fullName.trim(),
      customerBusinessName: input.customer.businessName.trim(),
      customerEmail: input.customer.email.toLowerCase().trim(),
      customerPhone: input.customer.phone.trim(),
      customerAddress: input.customer.businessAddress.trim(),
      projectId: input.project?.id || '',
      projectCode: input.project?.projectCode || '',
      salesRepUid: input.customer.salesRepUid || actorUid,
      issueDate: input.issueDate,
      dueDate: input.dueDate,
      items: input.items,
      totalAmount,
      amountPaid,
      outstandingBalance,
      status,
      notes: input.notes?.trim() || '',
      createdByUid: actorUid,
      createdAt: now,
      updatedAt: now,
    };

    try {
      // Save the invoice independently so a secondary activity-log or notification
      // permission failure cannot block invoice issuance for authorized staff.
      await setDoc(doc(db, 'invoices', id), invoice);

      // Audit log and admin notification are ancillary. Attempt them separately;
      // their failure must not make the user think a successfully saved invoice failed.
      try {
        const followUpBatch = writeBatch(db);
        appendLogAndNotif(
          followUpBatch,
          {
            action: 'created',
            entityType: 'invoice',
            entityId: id,
            summary: `Issued invoice ${invoice.invoiceNumber} for ${invoice.customerBusinessName} (₦${totalAmount.toLocaleString('en-NG')})`,
          },
          outstandingBalance > 0
            ? {
                targetRole: 'admins',
                type: 'outstanding_balance',
                title: 'New Invoice Issued',
                message: `${invoice.invoiceNumber} issued to ${invoice.customerBusinessName} with balance ₦${outstandingBalance.toLocaleString('en-NG')}.`,
                entityType: 'invoice',
                entityId: id,
              }
            : undefined
        );
        await followUpBatch.commit();
      } catch (followUpError) {
        console.error('Invoice saved, but audit log/notification failed:', followUpError);
      }
      return invoice;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `invoices/${id}`);
    }
  };

  const updateInvoice: DataContextValue['updateInvoice'] = async (invoiceId, input) => {
    if (!isSuperAdmin) throw new Error('Only the Super Admin can edit invoices.');
    const existing = invoices.find((invoice) => invoice.id === invoiceId);
    if (!existing) throw new Error('Invoice not found. Refresh and try again.');
    const now = new Date().toISOString();
    const totalAmount = input.items.reduce((sum, item) => sum + Number(item.total || 0), 0);
    const amountPaid = existing.amountPaid;
    if (totalAmount < amountPaid) throw new Error('The invoice total cannot be lower than the amount already paid.');
    const outstandingBalance = Math.max(0, totalAmount - amountPaid);
    const status: Invoice['status'] = outstandingBalance <= 0 ? 'Paid' : amountPaid > 0 ? 'Partially Paid' : input.dueDate < todayISO() ? 'Overdue' : 'Unpaid';
    const updated: Invoice = {
      ...existing,
      customerName: input.customer.fullName.trim(),
      customerBusinessName: input.customer.businessName.trim(),
      customerEmail: input.customer.email.trim().toLowerCase(),
      customerPhone: input.customer.phone.trim(),
      customerAddress: input.customer.businessAddress.trim(),
      issueDate: input.issueDate,
      dueDate: input.dueDate,
      items: input.items,
      totalAmount,
      amountPaid,
      outstandingBalance,
      status,
      notes: input.notes?.trim() || '',
      updatedAt: now,
    };
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'invoices', invoiceId), updated);
      appendLogAndNotif(batch, { action: 'updated', entityType: 'invoice', entityId: invoiceId, summary: `Updated invoice ${existing.invoiceNumber}` });
      await batch.commit();
      return updated;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `invoices/${invoiceId}`);
    }
  };

  const deleteInvoice: DataContextValue['deleteInvoice'] = async (invoiceId) => {
    if (!isSuperAdmin) throw new Error('Only the Super Admin can delete invoices.');
    const existing = invoices.find((invoice) => invoice.id === invoiceId);
    if (!existing) throw new Error('Invoice not found. Refresh and try again.');
    if (payments.some((payment) => payment.invoiceId === invoiceId)) throw new Error('This invoice has linked payment records and cannot be deleted.');
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'invoices', invoiceId));
      appendLogAndNotif(batch, { action: 'deleted', entityType: 'invoice', entityId: invoiceId, summary: `Deleted invoice ${existing.invoiceNumber}` });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `invoices/${invoiceId}`);
    }
  };

  const recordPayment: DataContextValue['recordPayment'] = async (input) => {
    const fin = projectFinancials.get(input.project.id);
    const remaining = fin ? fin.outstandingBalance : input.amount;
    const minPayment = settings.minimumPaymentAmount || 50000;

    if (input.amount <= 0) {
      throw new Error('Payment amount must be greater than ₦0.');
    }
    if (remaining >= minPayment && input.amount < minPayment && !isSuperAdmin) {
      throw new Error(
        `Minimum customer payment is ₦${minPayment.toLocaleString('en-NG')} (unless clearing a smaller remaining balance).`
      );
    }

    const now = new Date().toISOString();
    const id = makeDocId('PAY');
    const payment: Payment = {
      id,
      receiptNumber: generateReceiptNumber(),
      projectId: input.project.id,
      projectCode: input.project.projectCode,
      invoiceId: input.invoice?.id || '',
      invoiceNumber: input.invoice?.invoiceNumber || '',
      customerId: input.project.customerId,
      customerName: input.project.customerBusinessName || input.project.customerName,
      customerEmail: fin?.customerEmail || input.invoice?.customerEmail || '',
      salesRepUid: input.project.salesRepUid,
      amount: Number(input.amount),
      paymentMethod: input.paymentMethod,
      paymentDate: input.paymentDate,
      transactionReference: input.transactionReference.trim(),
      notes: input.notes?.trim() || '',
      verificationStatus: 'pending',
      recordedByUid: actorUid,
      recordedByName: actorName,
      createdAt: now,
      updatedAt: now,
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'payments', id), payment);
      appendLogAndNotif(
        batch,
        {
          action: 'created',
          entityType: 'payment',
          entityId: id,
          summary: `Recorded pending payment ${payment.receiptNumber} of ₦${payment.amount.toLocaleString('en-NG')} (Ref: ${payment.transactionReference})`,
        },
        {
          targetRole: 'admins',
          type: 'payment_recorded',
          title: 'Payment Awaiting Admin Verification',
          message: `${actorName} recorded ₦${payment.amount.toLocaleString('en-NG')} from ${payment.customerName} (Ref: ${payment.transactionReference}).`,
          entityType: 'payment',
          entityId: id,
        }
      );
      await batch.commit();
      return payment;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `payments/${id}`);
    }
  };

  const verifyPayment: DataContextValue['verifyPayment'] = async (payment, decision) => {
    const now = new Date().toISOString();
    try {
      const batch = writeBatch(db);
      const updatedPayment: Payment = {
        ...payment,
        verificationStatus: decision,
        verifiedByUid: actorUid,
        verifiedByName: actorName,
        verifiedAt: now,
        updatedAt: now,
      };
      batch.set(doc(db, 'payments', payment.id), updatedPayment);

      if (decision === 'confirmed') {
        // Update Project Financial balance & payment status
        const fin = projectFinancials.get(payment.projectId);
        if (fin) {
          const newTotalPaid = fin.totalPaid + payment.amount;
          const newBalance = Math.max(0, fin.agreedPrice - newTotalPaid);
          const newPayStatus: ProjectFinancial['paymentStatus'] =
            newBalance <= 0 ? 'Fully Paid' : newTotalPaid > 0 ? 'Partially Paid' : 'Unpaid';
          batch.set(doc(db, 'projectFinancials', payment.projectId), {
            ...fin,
            totalPaid: newTotalPaid,
            outstandingBalance: newBalance,
            paymentStatus: newPayStatus,
            updatedAt: now,
          });

          const customerProjectsForPayment = projects.filter((project) => project.customerId === payment.customerId);
          if (customerProjectsForPayment.length > 0) {
            const totalOutstandingAfterPayment = customerProjectsForPayment.reduce((sum, project) => {
              if (project.id === payment.projectId) return sum + newBalance;
              return sum + Number(projectFinancials.get(project.id)?.outstandingBalance ?? 0);
            }, 0);
            const everyProjectHasFinancials = customerProjectsForPayment.every((project) => project.id === payment.projectId || projectFinancials.has(project.id));
            const customer = customers.find((item) => item.id === payment.customerId);
            if (customer && everyProjectHasFinancials && totalOutstandingAfterPayment <= 0) {
              batch.set(doc(db, 'customers', customer.id), { ...customer, paidInFull: true, paidInFullAt: now, paidInFullByUid: actorUid, updatedAt: now });
            }
          }
        }

        // Update linked Invoice if specified
        if (payment.invoiceId) {
          const inv = invoices.find((i) => i.id === payment.invoiceId);
          if (inv) {
            const newPaid = inv.amountPaid + payment.amount;
            const newBal = Math.max(0, inv.totalAmount - newPaid);
            const newStatus: Invoice['status'] =
              newBal <= 0 ? 'Paid' : newPaid > 0 ? 'Partially Paid' : inv.status;
            batch.set(doc(db, 'invoices', inv.id), {
              ...inv,
              amountPaid: newPaid,
              outstandingBalance: newBal,
              status: newStatus,
              updatedAt: now,
            });
          }
        }


      }

      appendLogAndNotif(
        batch,
        {
          action: decision === 'confirmed' ? 'verified' : 'rejected',
          entityType: 'payment',
          entityId: payment.id,
          summary: `${decision === 'confirmed' ? 'Confirmed' : 'Rejected'} payment ${payment.receiptNumber} (₦${payment.amount.toLocaleString('en-NG')})`,
        },
        {
          targetRole: 'staff',
          targetUid: payment.recordedByUid,
          type: 'payment_verified',
          title: `Payment ${decision === 'confirmed' ? 'Confirmed' : 'Rejected'}`,
          message: `Payment ${payment.receiptNumber} of ₦${payment.amount.toLocaleString('en-NG')} for ${payment.customerName} was ${decision}.`,
          entityType: 'payment',
          entityId: payment.id,
        }
      );
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `payments/${payment.id}`);
    }
  };

  const updateCommissionPayout: DataContextValue['updateCommissionPayout'] = async (
    commissionId,
    payoutStatus,
    payoutReference,
    paymentAmount
  ) => {
    const existing = commissions.find((c) => c.id === commissionId);
    if (!existing) throw new Error('Commission record not found.');
    const now = new Date().toISOString();
    const previousPaid = Number(existing.amountPaid ?? (existing.payoutStatus === 'paid' ? existing.commissionAmount : 0));
    const requestedPayment = typeof paymentAmount === 'number' ? paymentAmount : payoutStatus === 'paid' ? Math.max(0, existing.commissionAmount - previousPaid) : 0;
    if (requestedPayment < 0 || previousPaid + requestedPayment > existing.commissionAmount) throw new Error('Commission payment exceeds the outstanding balance.');
    const nextPaid = previousPaid + requestedPayment;
    const nextStatus: Commission['payoutStatus'] = nextPaid >= existing.commissionAmount ? 'paid' : nextPaid > 0 ? 'approved' : payoutStatus;
    const updated: Commission = {
      ...existing,
      payoutStatus: nextStatus,
      amountPaid: nextPaid,
      payoutReference: payoutReference?.trim() || existing.payoutReference || '',
      approvedByUid: actorUid,
      paidAt: nextStatus === 'paid' ? now : existing.paidAt || '',
      updatedAt: now,
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'commissions', commissionId), updated);
      appendLogAndNotif(
        batch,
        {
          action: requestedPayment > 0 ? 'paid' : 'approved',
          entityType: 'commission',
          entityId: commissionId,
          summary: `Recorded commission payment of ₦${requestedPayment.toLocaleString('en-NG')} for ${existing.salesRepName}. Paid: ₦${nextPaid.toLocaleString('en-NG')} of ₦${existing.commissionAmount.toLocaleString('en-NG')}.`,
        },
        {
          targetRole: 'staff',
          targetUid: existing.salesRepUid,
          type: 'commission_paid',
          title: requestedPayment > 0 ? 'Commission Payment Recorded' : 'Commission Approved',
          message: requestedPayment > 0 ? `A commission payment of ₦${requestedPayment.toLocaleString('en-NG')} was recorded. Paid so far: ₦${nextPaid.toLocaleString('en-NG')} of ₦${existing.commissionAmount.toLocaleString('en-NG')}.` : `Your commission (${existing.projectCode || existing.projectId}) has been approved.`,
          entityType: 'commission',
          entityId: commissionId,
        }
      );
      // A commission becomes a company expense only when the Super Admin records it as paid.
      // The deterministic expense ID prevents duplicate expense entries on repeat clicks.
      if (requestedPayment > 0) {
        const expenseId = makeDocId('EXP');
        const expense: Expense = {
          id: expenseId,
          expenseCode: expenseId,
          description: `Commission payout — ${existing.salesRepName} — ${existing.projectCode || existing.projectId}`,
          category: 'Staff Commission Payout',
          amount: requestedPayment,
          expenseDate: todayISO(),
          paymentMethod: 'Bank Transfer',
          responsiblePerson: existing.salesRepName,
          receiptUrl: '',
          receiptName: '',
          recordedByUid: actorUid,
          recordedByName: actorName,
          createdAt: now,
          updatedAt: now,
        };
        batch.set(doc(db, 'expenses', expenseId), expense);
      }
      await batch.commit();

      if (requestedPayment > 0 && firebaseUser) {
        try {
          const idToken = await firebaseUser.getIdToken();
          await fetch('/api/send-notification', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
            body: JSON.stringify({ event: 'commission_paid', staffName: existing.salesRepName, staffEmail: staffMembers.find((member) => member.uid === existing.salesRepUid)?.email || '', commissionAmount: requestedPayment, commissionReference: payoutReference || commissionId }),
          });
        } catch (emailError) {
          console.warn('Commission payout saved, but email notification could not be sent:', emailError);
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `commissions/${commissionId}`);
    }
  };

  const recordStaffSalaryPayment: DataContextValue['recordStaffSalaryPayment'] = async (input) => {
    if (!isSuperAdmin) throw new Error('Only Super Admin can record salary payments.');
    const member = staffMembers.find((item) => item.uid === input.staffUid);
    if (!member) throw new Error('Staff member not found.');
    const salaryAmount = Math.max(0, Number(input.salaryAmount));
    const paymentAmount = Math.max(0, Number(input.paymentAmount));
    if (!input.period || !/^\d{4}-\d{2}$/.test(input.period)) throw new Error('Choose a valid salary month.');
    if (salaryAmount <= 0 || paymentAmount <= 0) throw new Error('Salary and payment amounts must be greater than zero.');
    const id = `SAL-${input.staffUid}-${input.period}`;
    const existing = staffSalaries.find((item) => item.id === id);
    const alreadyPaid = existing?.amountPaid || 0;
    if (existing && existing.salaryAmount !== salaryAmount && alreadyPaid > 0) throw new Error('A salary amount cannot be changed after a payment has been recorded.');
    if (alreadyPaid + paymentAmount > salaryAmount) throw new Error('Payment exceeds the remaining salary balance.');
    const now = new Date().toISOString();
    const nextPaid = alreadyPaid + paymentAmount;
    const salary: StaffSalary = {
      id, staffUid: member.uid, staffName: member.fullName, staffEmail: member.email,
      period: input.period, salaryAmount, amountPaid: nextPaid,
      paymentReference: input.paymentReference.trim(),
      paidAt: nextPaid >= salaryAmount ? now : existing?.paidAt || '',
      createdByUid: existing?.createdByUid || actorUid,
      createdAt: existing?.createdAt || now, updatedAt: now,
    };
    const expenseId = makeDocId('EXP');
    const expense: Expense = {
      id: expenseId, expenseCode: generateExpenseCode(),
      description: `Salary payment — ${member.fullName} — ${input.period}`,
      category: 'Staff Salary Payout', amount: paymentAmount, expenseDate: todayISO(),
      paymentMethod: 'Bank Transfer', responsiblePerson: member.fullName,
      receiptUrl: '', receiptName: '', recordedByUid: actorUid, recordedByName: actorName,
      createdAt: now, updatedAt: now,
    };
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'staffSalaries', id), salary);
      batch.set(doc(db, 'expenses', expenseId), expense);
      appendLogAndNotif(batch, {
        action: 'paid', entityType: 'salary', entityId: id,
        summary: `Recorded salary payment of ₦${paymentAmount.toLocaleString('en-NG')} for ${member.fullName} (${input.period}). Total paid: ₦${nextPaid.toLocaleString('en-NG')} of ₦${salaryAmount.toLocaleString('en-NG')}.`,
      }, {
        targetRole: 'staff', targetUid: member.uid, type: 'salary_paid', title: 'Salary Payment Recorded',
        message: `A salary payment of ₦${paymentAmount.toLocaleString('en-NG')} for ${input.period} has been recorded. Paid so far: ₦${nextPaid.toLocaleString('en-NG')} of ₦${salaryAmount.toLocaleString('en-NG')}.`,
        entityType: 'salary', entityId: id,
      });
      await batch.commit();
      if (firebaseUser) {
        try {
          const idToken = await firebaseUser.getIdToken();
          const response = await fetch('/api/send-notification', {
            method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
            body: JSON.stringify({ event: 'salary_paid', staffName: member.fullName, staffEmail: member.email, salaryAmount, commissionAmount: paymentAmount, salaryPeriod: input.period, commissionReference: input.paymentReference.trim() }),
          });
          if (!response.ok) console.warn('Salary saved, but email notification failed:', await response.json().catch(() => ({})));
        } catch (emailError) { console.warn('Salary saved, but email notification could not be sent:', emailError); }
      }
    } catch (error) { handleFirestoreError(error, OperationType.WRITE, `staffSalaries/${id}`); }
  };

  const createExpense: DataContextValue['createExpense'] = async (input) => {
    const now = new Date().toISOString();
    const id = makeDocId('EXP');
    const expense: Expense = {
      id,
      expenseCode: generateExpenseCode(),
      description: input.description.trim(),
      category: input.category,
      amount: Number(input.amount),
      expenseDate: input.expenseDate,
      paymentMethod: input.paymentMethod,
      responsiblePerson: input.responsiblePerson.trim(),
      receiptUrl: input.receiptUrl || '',
      receiptName: input.receiptName || '',
      recordedByUid: actorUid,
      recordedByName: actorName,
      createdAt: now,
      updatedAt: now,
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'expenses', id), expense);
      appendLogAndNotif(batch, {
        action: 'created',
        entityType: 'expense',
        entityId: id,
        summary: `Recorded expense ${expense.expenseCode}: ${expense.description} (₦${expense.amount.toLocaleString('en-NG')})`,
      });
      await batch.commit();
      return expense;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `expenses/${id}`);
    }
  };

  const inviteStaff: DataContextValue['inviteStaff'] = async (input) => {
    const now = new Date().toISOString();
    const id = makeDocId('INVSTF');
    const invite: StaffInvite = {
      id,
      staffCode: generateStaffCode(),
      fullName: input.fullName.trim(),
      email: input.email.toLowerCase().trim(),
      phone: input.phone?.trim() || '',
      department: input.department,
      position: input.position.trim(),
      role: input.role,
      additionalRoles: (input.additionalRoles || []).filter((role) => role !== input.role),
      bankName: input.bankName?.trim() || '',
      bankAccountNumber: input.bankAccountNumber?.trim() || '',
      bankAccountName: input.bankAccountName?.trim() || '',
      joinedAt: input.joinedAt || now.slice(0, 10),
      status: 'invited',
      createdByUid: actorUid,
      createdAt: now,
      updatedAt: now,
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'staffInvites', id), invite);
      appendLogAndNotif(batch, {
        action: 'created',
        entityType: 'staffInvite',
        entityId: id,
        summary: `Invited staff member ${invite.fullName} (${invite.email}) as ${invite.role} in ${invite.department}`,
      });
      await batch.commit();
      return invite;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `staffInvites/${id}`);
    }
  };

  const updateStaffStatusAndRole: DataContextValue['updateStaffStatusAndRole'] = async (
    uid,
    updates
  ) => {
    const existing = staffMembers.find((s) => s.uid === uid);
    if (!existing) throw new Error('Staff record not found.');
    const now = new Date().toISOString();
    const updated: StaffMember = { ...existing, ...updates, updatedAt: now };
    // A blank commission override means remove the override and use the company default.
    // Do not persist an explicit undefined value: Firestore rejects it.
    if (
      Object.prototype.hasOwnProperty.call(updates, 'commissionRateOverride') &&
      updates.commissionRateOverride === undefined
    ) {
      delete updated.commissionRateOverride;
    }
    const updatedPublic: StaffPublic = {
      uid: updated.uid,
      staffCode: updated.staffCode,
      fullName: updated.fullName,
      department: updated.department,
      position: updated.position,
      role: updated.role,
      additionalRoles: updated.additionalRoles || [],
      employmentStatus: updated.employmentStatus,
      updatedAt: now,
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'staff', uid), updated);
      batch.set(doc(db, 'staffPublic', uid), updatedPublic);
      appendLogAndNotif(batch, {
        action: updates.employmentStatus || 'updated',
        entityType: 'staff',
        entityId: uid,
        summary: `Updated staff ${updated.fullName} (${updated.staffCode}) — Role: ${updated.role}, Status: ${updated.employmentStatus}`,
      });
      await batch.commit();

      if (
        updates.employmentStatus &&
        updates.employmentStatus !== existing.employmentStatus &&
        ['active', 'suspended', 'revoked'].includes(updates.employmentStatus) &&
        firebaseUser
      ) {
        try {
          const idToken = await firebaseUser.getIdToken();
          const response = await fetch('/api/send-notification', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
            body: JSON.stringify({
              event: updates.employmentStatus === 'active' ? 'staff_approved' : 'staff_rejected',
              staffName: updated.fullName,
              staffEmail: updated.email,
            }),
          });
          if (!response.ok) console.warn('Staff status was saved, but the email notification failed:', await response.json().catch(() => ({})));
        } catch (emailError) {
          console.warn('Staff status was saved, but the email notification could not be sent:', emailError);
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `staff/${uid}`);
    }
  };

  const updateOwnStaffProfile: DataContextValue['updateOwnStaffProfile'] = async (updates) => {
    if (!staffProfile) throw new Error('No staff profile loaded.');
    const now = new Date().toISOString();
    const updated: StaffMember = {
      ...staffProfile,
      fullName: updates.fullName.trim(),
      phone: updates.phone.trim(),
      bankName: updates.bankName.trim(),
      bankAccountNumber: updates.bankAccountNumber.trim(),
      bankAccountName: updates.bankAccountName.trim(),
      updatedAt: now,
    };
    const updatedPublic: StaffPublic = {
      uid: updated.uid,
      staffCode: updated.staffCode,
      fullName: updated.fullName,
      department: updated.department,
      position: updated.position,
      role: updated.role,
      additionalRoles: updated.additionalRoles || [],
      employmentStatus: updated.employmentStatus,
      updatedAt: now,
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'staff', updated.uid), updated);
      batch.set(doc(db, 'staffPublic', updated.uid), updatedPublic);
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `staff/${staffProfile.uid}`);
    }
  };

  const revokeStaffInvite: DataContextValue['revokeStaffInvite'] = async (inviteId) => {
    try {
      await deleteDoc(doc(db, 'staffInvites', inviteId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `staffInvites/${inviteId}`);
    }
  };

  const updateCompanySettings: DataContextValue['updateCompanySettings'] = async (updates) => {
    const now = new Date().toISOString();
    const next: CompanySettings = {
      ...updates,
      updatedByUid: actorUid,
      updatedAt: now,
    };
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'settings', 'company'), next);
      appendLogAndNotif(batch, {
        action: 'updated',
        entityType: 'settings',
        entityId: 'company',
        summary: `Super Admin updated company settings (Bank: ${next.bankName} ${next.bankAccountNumber}, Min Payment: ₦${next.minimumPaymentAmount.toLocaleString('en-NG')})`,
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'settings/company');
    }
  };

  const markNotificationRead = async (notificationId: string) => {
    try {
      await updateDoc(doc(db, 'notifications', notificationId), { isRead: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
    }
  };

  const markAllNotificationsRead = async () => {
    const unread = notifications.filter((n) => !n.isRead);
    if (unread.length === 0) return;
    try {
      const batch = writeBatch(db);
      unread.slice(0, 50).forEach((n) => {
        batch.update(doc(db, 'notifications', n.id), { isRead: true });
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'notifications');
    }
  };

  return (
    <DataContext.Provider
      value={{
        settings,
        customers,
        customerReferrals,
        projects,
        projectFinancials,
        onboardingForms,
        invoices,
        payments,
        commissions,
        staffSalaries,
        expenses,
        staffMembers,
        staffPublic,
        staffInvites,
        notifications,
        activityLogs,
        leads,
        salesReports,
        loadingData,
        createCustomer,
        updateCustomer,
        deleteCustomer,
        createCustomerReferral,
        recordCustomerReferralPayment,
        createLead,
        updateLead,
        createSalesReport,
        reviewSalesReport,
        createProject,
        updateProjectAdmin,
        updateProjectDeveloper,
        addProjectDeliverable,
        createOnboardingForm,
        submitOnboardingForm,
        markOnboardingReviewed,
        createInvoice,
        updateInvoice,
        deleteInvoice,
        recordPayment,
        verifyPayment,
        updateCommissionPayout,
        recordStaffSalaryPayment,
        createExpense,
        inviteStaff,
        updateStaffStatusAndRole,
        updateOwnStaffProfile,
        revokeStaffInvite,
        updateCompanySettings,
        markNotificationRead,
        markAllNotificationsRead,
      }}
    >
      {children}
    </DataContext.Provider>
  );
};

export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) {
    throw new Error('useData must be used inside DataProvider');
  }
  return ctx;
}
