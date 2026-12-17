import React, { useEffect, useMemo, useRef, useState } from 'react';
import { addDoc, arrayRemove, arrayUnion, collection, doc, getDoc, increment, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { MessageCircle, Send, Users, Plus, ArrowLeft } from 'lucide-react';
import { db, storage } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';

type Conversation = { id: string; title?: string; type: 'direct' | 'group'; participants: string[]; participantLabels?: Record<string,string>; lastMessage?: string; updatedAt?: any; createdByUid: string };
type ChatMessage = { id: string; text: string; audioUrl?: string; senderUid: string; senderSurname: string; senderPosition: string; createdAt?: any; deliveredTo?: string[]; readBy?: string[] };

const surname = (name: string) => (name || 'Staff').trim().split(/\s+/).filter(Boolean).slice(-1)[0] || 'Staff';

export const ChatView: React.FC = () => {
  const { firebaseUser, staffProfile, isActiveStaff, isSuperAdmin } = useAuth();
  const { staffPublic } = useData();
  const uid = firebaseUser?.uid || '';
  const canChat = isActiveStaff || isSuperAdmin;
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [groupMode, setGroupMode] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [recording, setRecording] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const activeStaff = useMemo(() => staffPublic.filter(s => s.employmentStatus === 'active'), [staffPublic]);
  const directoryStaff = useMemo(() => staffPublic.filter(s => s.employmentStatus === 'active' && s.uid !== uid), [staffPublic, uid]);
  const current = conversations.find(c => c.id === activeId);
  const currentOtherParticipants = current?.participants.filter(p => p !== uid) || [];

  useEffect(() => {
    if (!uid || !canChat) return;
    const q = query(collection(db, 'chatConversations'), where('participants', 'array-contains', uid));
    return onSnapshot(q, snap => setConversations(snap.docs.map(d => ({ ...(d.data() as Conversation), id: d.id })).sort((a,b) => (b.updatedAt?.seconds || 0) - (a.updatedAt?.seconds || 0))), e => setError(e.message));
  }, [uid, canChat]);

  useEffect(() => {
    if (!activeId || !uid || !canChat) { setMessages([]); return; }
    const q = query(collection(db, 'chatConversations', activeId, 'messages'), orderBy('createdAt', 'asc'));
    return onSnapshot(q, snap => { const incoming = snap.docs.map(d => ({ ...(d.data() as ChatMessage), id: d.id })); setMessages(incoming); incoming.filter(m => m.senderUid !== uid && !(m.readBy || []).includes(uid)).forEach(m => updateDoc(doc(db, 'chatConversations', activeId, 'messages', m.id), { deliveredTo: arrayUnion(uid), readBy: arrayUnion(uid) }).catch(() => {})); updateDoc(doc(db, 'chatConversations', activeId), { unreadFor: arrayRemove(uid), [`unreadCountByUid.${uid}`]: 0 }).catch(() => {}); }, e => setError(e.message));
  }, [activeId, uid, canChat]);

  const openDirect = async (personUid: string) => {
    if (!uid || personUid === uid) return;
    const participants = [uid, personUid].sort();
    const id = 'dm_' + participants.join('_');
    const person = activeStaff.find(s => s.uid === personUid);
    const labels = {
      [uid]: surname(staffProfile?.fullName || firebaseUser?.displayName || 'Staff') + ' (' + (staffProfile?.position || 'Staff') + ')',
      [personUid]: surname(person?.fullName || 'Staff') + ' (' + (person?.position || 'Staff') + ')'
    };
    try {
      const conversationRef = doc(db, 'chatConversations', id);
      const existingConversation = await getDoc(conversationRef);
      if (!existingConversation.exists()) {
        await setDoc(conversationRef, { type: 'direct', participants, participantLabels: labels, createdByUid: uid, updatedAt: serverTimestamp(), lastMessage: '' });
      }
      setConversations(prev => prev.some(item => item.id === id) ? prev : [{ id, type: 'direct', participants, participantLabels: labels, createdByUid: uid, lastMessage: '', updatedAt: { seconds: Date.now()/1000 } }, ...prev]);
      setActiveId(id);
      setGroupMode(false);
      setError('');
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to open chat.'); }
  };

  const createGroup = async () => {
    if (!uid || !groupName.trim() || selected.length === 0) return;
    const participants = Array.from(new Set([uid, ...selected]));
    const labels: Record<string,string> = {};
    participants.forEach(id => { const p = activeStaff.find(s => s.uid === id); labels[id] = surname(p?.fullName || (id === uid ? staffProfile?.fullName : 'Staff') || 'Staff') + ' (' + (p?.position || (id === uid ? staffProfile?.position : 'Staff') || 'Staff') + ')'; });
    try {
      const ref = doc(collection(db, 'chatConversations'));
      await setDoc(ref, { type: 'group', title: groupName.trim(), participants, participantLabels: labels, createdByUid: uid, updatedAt: serverTimestamp(), lastMessage: '' });
      setActiveId(ref.id); setGroupMode(false); setGroupName(''); setSelected([]); setError('');
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to create group.'); }
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !current || !uid || !canChat) return;
    const label = surname(staffProfile?.fullName || firebaseUser?.displayName || 'Staff');
    try {
      await addDoc(collection(db, 'chatConversations', current.id, 'messages'), { text, senderUid: uid, senderSurname: label, senderPosition: staffProfile?.position || 'Staff', createdAt: serverTimestamp(), deliveredTo: [uid], readBy: [uid] });
      await updateDoc(doc(db, 'chatConversations', current.id), { lastMessage: text, lastSenderUid: uid, unreadFor: current.participants.filter(p => p !== uid), ...Object.fromEntries(current.participants.filter(p => p !== uid).map(p => [`unreadCountByUid.${p}`, increment(1)])), updatedAt: serverTimestamp() });
      setDraft('');
    } catch (e) { setError(e instanceof Error ? e.message : 'Message could not be sent.'); }
  };

  const startVoiceRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = event => { if (event.data.size) audioChunksRef.current.push(event.data); };
      recorder.onstop = async () => {
        stream.getTracks().forEach(track => track.stop());
        if (!current || !uid || audioChunksRef.current.length === 0) return;
        try {
          const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
          const audioRef = ref(storage, `visibyl/chat-audio/${current.id}/${uid}_${Date.now()}.webm`);
          await uploadBytes(audioRef, blob);
          const audioUrl = await getDownloadURL(audioRef);
          const label = surname(staffProfile?.fullName || firebaseUser?.displayName || 'Staff');
          await addDoc(collection(db, 'chatConversations', current.id, 'messages'), { text: 'Voice note', audioUrl, senderUid: uid, senderSurname: label, senderPosition: staffProfile?.position || 'Staff', createdAt: serverTimestamp(), deliveredTo: [uid], readBy: [uid] });
          await updateDoc(doc(db, 'chatConversations', current.id), { lastMessage: '🎤 Voice note', lastSenderUid: uid, unreadFor: current.participants.filter(p => p !== uid), ...Object.fromEntries(current.participants.filter(p => p !== uid).map(p => [`unreadCountByUid.${p}`, increment(1)])), updatedAt: serverTimestamp() });
        } catch (err) { setError(err instanceof Error ? err.message : 'Voice note could not be sent.'); }
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch (err) { setError('Microphone access denied or unavailable.'); }
  };
  const stopVoiceRecording = () => { recorderRef.current?.stop(); setRecording(false); };

  if (!canChat) return <div className="p-6 text-sm text-slate-600">Chat is available to active staff and Super Admin.</div>;

  return <div className="h-[calc(100dvh-9rem)] min-h-[520px] bg-white border border-slate-200 rounded-2xl overflow-hidden flex shadow-sm">
    <aside className={`w-full sm:w-80 border-r border-slate-200 flex-col ${activeId ? 'hidden sm:flex' : 'flex'}`}>
      <div className="p-4 bg-[#0B1B3D] text-white flex items-center justify-between"><div><h2 className="font-bold">VISIBYL Chat</h2><p className="text-xs text-blue-100">Team conversations</p></div>{isSuperAdmin && <button onClick={() => setGroupMode(v => !v)} className="p-2 rounded-lg bg-white/10" title="Create staff group"><Users size={18}/></button>}</div>
      {groupMode && isSuperAdmin && <div className="p-3 border-b space-y-2"><input value={groupName} onChange={e=>setGroupName(e.target.value)} placeholder="Group name" className="w-full border rounded-lg p-2 text-sm"/><div className="max-h-36 overflow-auto space-y-1">{directoryStaff.map(s=><label key={s.uid} className="flex gap-2 text-xs p-1"><input type="checkbox" checked={selected.includes(s.uid)} onChange={e=>setSelected(v=>e.target.checked?[...v,s.uid]:v.filter(x=>x!==s.uid))}/>{surname(s.fullName)} <span className="text-slate-500">({s.position})</span></label>)}</div><button onClick={createGroup} className="w-full bg-[#0144D8] text-white rounded-lg py-2 text-xs font-semibold">Create group</button></div>}
      <div className="p-3 border-b"><p className="text-[11px] uppercase font-bold text-slate-400 mb-2">Start a conversation</p><div className="grid grid-cols-1 sm:grid-cols-2 gap-2">{directoryStaff.map(s=><button type="button" key={s.uid} onClick={()=>openDirect(s.uid)} className="w-full shrink-0 rounded-xl border border-blue-200 bg-blue-50 px-3 py-3 text-left hover:bg-blue-100 active:scale-[.99]"><p className="text-sm font-bold">{surname(s.fullName)}</p><p className="text-xs text-slate-600">({s.position})</p><p className="text-[11px] font-semibold text-[#0144D8] mt-1">Open private DM →</p></button>)}</div></div>
      <div className="flex-1 overflow-y-auto divide-y">{conversations.map(c=><button key={c.id} onClick={()=>setActiveId(c.id)} className={`w-full p-4 text-left hover:bg-slate-50 ${activeId===c.id?'bg-blue-50':''}`}><p className="font-semibold text-sm">{c.type==='group'?c.title:(c.participantLabels?.[c.participants.find(p=>p!==uid)||'']||'Direct chat')}</p><p className="text-xs text-slate-500 truncate mt-1">{c.lastMessage || 'No messages yet'}</p></button>)}</div>
    </aside>
    <section className={`flex-1 min-w-0 flex-col bg-[#F5F7FB] ${activeId?'flex':'hidden sm:flex'}`}>
      {current ? <><header className="p-3 sm:p-4 bg-white border-b flex items-center gap-3"><button className="sm:hidden" onClick={()=>setActiveId('')}><ArrowLeft/></button><div className="w-9 h-9 rounded-full bg-blue-100 text-[#0144D8] flex items-center justify-center"><MessageCircle size={18}/></div><div className="min-w-0"><p className="font-bold text-sm">{current.type==='group'?current.title:(current.participantLabels?.[current.participants.find(p=>p!==uid)||'']||'Direct chat')}</p><p className="text-[11px] text-slate-500">{current.type==='group'?current.participants.length+' members · tap a member to DM':'Private conversation'}</p></div></header>
      {current.type==='group' && <div className="px-3 py-2 bg-white border-b flex gap-2 overflow-x-auto">{currentOtherParticipants.map(personUid=><button key={personUid} onClick={()=>openDirect(personUid)} className="shrink-0 rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-[#0144D8]">DM {current.participantLabels?.[personUid] || surname(activeStaff.find(s=>s.uid===personUid)?.fullName || 'Staff')}</button>)}</div>}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">{messages.map(m=><div key={m.id} className={`flex ${m.senderUid===uid?'justify-end':'justify-start'}`}><div className={`max-w-[85%] rounded-2xl px-3 py-2 shadow-sm ${m.senderUid===uid?'bg-[#DCE8FF] rounded-br-sm':'bg-white rounded-bl-sm'}`}><p className="text-[11px] font-bold text-[#0144D8] mb-1">{m.senderSurname} <span className="font-medium text-slate-500">({m.senderPosition})</span></p><p className="text-sm whitespace-pre-wrap break-words">{m.audioUrl ? '🎤 Voice note' : m.text}</p>{m.audioUrl && <audio controls preload="metadata" src={m.audioUrl} className="mt-2 max-w-full"/>}<p className="text-[10px] text-slate-400 text-right mt-1">{m.createdAt?.toDate ? m.createdAt.toDate().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}) : 'Sending…'}</p>{m.senderUid===uid && <p className={`text-[10px] text-right ${current.participants.filter(p=>p!==uid).every(p=>(m.readBy||[]).includes(p))?'text-blue-600 font-semibold':''}`}>{current.participants.filter(p=>p!==uid).every(p=>(m.readBy||[]).includes(p))?'Seen ✓✓':current.participants.filter(p=>p!==uid).every(p=>(m.deliveredTo||[]).includes(p))?'Delivered ✓✓':'Sent ✓'}</p>}</div></div>)}</div>
      <form onSubmit={sendMessage} className="p-3 bg-white border-t flex gap-2"><button type="button" onClick={recording?stopVoiceRecording:startVoiceRecording} className={`px-3 rounded-full border text-xs font-semibold ${recording?'bg-red-600 text-white':'text-slate-600'}`}>{recording?'Stop ●':'Voice'}</button><input value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Type a message…" className="flex-1 min-w-0 rounded-full border border-slate-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#0144D8]"/><button type="submit" disabled={!draft.trim()} className="w-11 h-11 rounded-full bg-[#0144D8] text-white flex items-center justify-center disabled:opacity-40"><Send size={18}/></button></form></> : <div className="flex-1 flex items-center justify-center text-center p-6"><div><MessageCircle className="mx-auto text-slate-300 mb-3" size={42}/><p className="font-semibold text-slate-700">Your team, connected.</p><p className="text-xs text-slate-500 mt-1">Tap a colleague below to open a private DM. Only Super Admin can create groups.</p></div></div>}
      {error && <p className="px-3 py-2 text-xs text-red-700 bg-red-50">{error}</p>}
    </section>
  </div>;
};
