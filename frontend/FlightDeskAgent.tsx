import React, {useEffect, useRef, useState} from 'react';
import {Bot, Check, CircleAlert, LoaderCircle, Maximize2, MessageCircle, Minimize2, Send, ShieldCheck, Sparkles, X} from 'lucide-react';

type Item = Record<string, any>;
type AgentAction = {
  type: 'raise_inspection' | 'assign_technician' | 'assign_qa';
  summary: string;
  aircraft_id?: number;
  schedule_id?: number;
  hours?: number;
  job_id?: number;
  technician_id?: number;
  qa_id?: number;
};
type Message = {role: 'user' | 'assistant'; content: string; action?: AgentAction; actionState?: 'pending' | 'done' | 'cancelled'};
type Props = {
  actor: Item;
  call: (path: string, options?: RequestInit) => Promise<any>;
  onActionComplete: () => Promise<void>;
};

const starterPrompts = [
  'What inspections need attention?',
  'Explain the inspection workflow',
  'What can I do in Flight Desk?',
];

export default function FlightDeskAgent({actor, call, onActionComplete}: Props) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [messages, setMessages] = useState<Message[]>([{role: 'assistant', content: `Hello ${actor.name.split(' ')[0]}. Ask about the inspections and workflow available to your role.`}]);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState(false);
  const [reviewing, setReviewing] = useState<number | null>(null);
  const [executing, setExecuting] = useState(false);
  const [actionError, setActionError] = useState('');
  const threadRef = useRef<HTMLDivElement>(null);
  const isAdmin = actor.role === 'admin';

  useEffect(() => {
    threadRef.current?.scrollTo?.({top: threadRef.current.scrollHeight, behavior: 'smooth'});
  }, [messages, pending]);

  async function sendMessage(value = draft) {
    const text = value.trim();
    if (!text || pending) return;
    const history = messages.slice(-8).map(({role, content}) => ({role, content}));
    setMessages(current => [...current, {role: 'user', content: text}]);
    setDraft('');
    setPending(true);
    try {
      const response = await call('/agent/chat', {method: 'POST', body: JSON.stringify({message: text, history})});
      setMessages(current => [...current, {role: 'assistant', content: response.reply, ...(response.action ? {action: response.action, actionState: 'pending' as const} : {})}]);
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'The agent could not answer. Try again.';
      setMessages(current => [...current, {role: 'assistant', content: detail, actionState: 'cancelled'}]);
    } finally {
      setPending(false);
    }
  }

  function closeReview() {
    if (reviewing === null || executing) return;
    setMessages(current => current.map((message, index) => index === reviewing ? {...message, actionState: 'cancelled'} : message));
    setReviewing(null);
    setActionError('');
  }

  async function confirmAction() {
    if (reviewing === null || executing) return;
    const message = messages[reviewing];
    const proposal = message?.action;
    if (!proposal) return;
    setExecuting(true);
    setActionError('');
    try {
      if (proposal.type === 'raise_inspection') {
        await call(`/aircraft/${proposal.aircraft_id}/raise-inspection`, {
          method: 'POST',
          body: JSON.stringify({hours: proposal.hours, schedule_id: proposal.schedule_id}),
        });
      } else if (proposal.type === 'assign_technician') {
        await call(`/jobs/${proposal.job_id}/assign`, {
          method: 'POST',
          body: JSON.stringify({technician_id: proposal.technician_id}),
        });
      } else if (proposal.type === 'assign_qa') {
        await call(`/jobs/${proposal.job_id}/assign-qa`, {
          method: 'POST',
          body: JSON.stringify({qa_id: proposal.qa_id}),
        });
      }
      setMessages(current => current.map((item, index) => index === reviewing ? {...item, actionState: 'done'} : item));
      setReviewing(null);
      await onActionComplete();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Action failed. No changes were confirmed.');
    } finally {
      setExecuting(false);
    }
  }

  const actionMessage = reviewing === null ? null : messages[reviewing];

  useEffect(() => {
    if (!open) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape' && reviewing === null) setOpen(false);
    }
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [open, reviewing]);

  return <>
    <button className="agentLauncher" type="button" title="Open Flight Desk Agent" aria-label="Open Flight Desk Agent" aria-expanded={open} onClick={() => setOpen(value => !value)}><MessageCircle size={23}/></button>
    {open&&<aside className={'agentPanel'+(expanded?' expanded':'')} aria-label="Flight Desk Agent chat">
    <div className="agentWorkspace">
      <div className="agentHeader">
        <div className="agentTitle"><div className="agentMark"><Bot size={20}/></div><div><div className="eyebrow">FLIGHT DESK ASSISTANT</div><h1>Flight Desk Agent</h1></div></div>
        <button className="agentExpand" type="button" title={expanded?'Restore chat size':'Expand chat'} aria-label={expanded?'Restore chat size':'Expand chat'} onClick={() => setExpanded(value => !value)}>{expanded?<Minimize2 size={17}/>:<Maximize2 size={17}/>}</button>
        <button className="agentClose" type="button" title="Close chat" aria-label="Close Flight Desk Agent" onClick={() => setOpen(false)}><X size={18}/></button>
        <div className="agentPrivacy"><ShieldCheck size={16}/><span>Answers use your role-visible records. AI provider receives your message and this context.</span></div>
      </div>
    <div className="agentThread" ref={threadRef} aria-live="polite" aria-label="Conversation">
      {messages.map((message, index) => <article className={'agentMessage '+message.role} key={index}>
        <div className="agentMessageLabel">{message.role === 'assistant' ? <><Bot size={14}/> Flight Desk Agent</> : 'You'}</div>
        <p>{message.content}</p>
        {message.action&&<div className="agentProposal">
          <div className="agentProposalIcon">{message.actionState === 'done' ? <Check size={17}/> : message.actionState === 'cancelled' ? <X size={17}/> : <Sparkles size={17}/>}</div>
          <div className="agentProposalText"><b>{message.actionState === 'done' ? 'Action completed' : message.actionState === 'cancelled' ? 'Action not run' : 'Proposed action'}</b><span>{message.action.summary}</span></div>
          {message.actionState === 'pending'&&<button type="button" onClick={() => {setReviewing(index);setActionError('')}}>Review</button>}
        </div>}
      </article>)}
      {pending&&<div className="agentThinking"><LoaderCircle size={16}/> Checking your workspace…</div>}
      {messages.length === 1&&<div className="agentPromptList" aria-label="Suggested questions">{starterPrompts.map(prompt=><button type="button" key={prompt} disabled={pending} onClick={() => void sendMessage(prompt)}>{prompt}</button>)}</div>}
    </div>
    <form className="agentComposer" onSubmit={event => {event.preventDefault();void sendMessage()}}>
      <textarea aria-label="Message Flight Desk Agent" placeholder="Ask about your visible inspections or the Flight Desk workflow" value={draft} maxLength={2000} rows={2} onChange={event => setDraft(event.target.value)} onKeyDown={event => {if(event.key === 'Enter'&&!event.shiftKey){event.preventDefault();void sendMessage()}}}/>
      <button className="primary agentSend" type="submit" disabled={pending||!draft.trim()} aria-label="Send message" title="Send message">{pending?<LoaderCircle size={17}/>:<Send size={17}/>}</button>
      <small>Informational support only. Physical inspections and QA decisions stay with qualified staff.{!isAdmin&&' Administrative actions are Shop Incharge only.'}</small>
    </form>
    {actionMessage?.action&&<div className="confirmBackdrop" role="presentation" onMouseDown={event => {if(event.target === event.currentTarget)closeReview()}}>
      <section className="confirmDialog agentConfirm" role="dialog" aria-modal="true" aria-labelledby="agent-confirm-title">
        <div className="confirmDialogHeader"><span className="confirmIcon"><CircleAlert size={20}/></span><button type="button" className="confirmClose" aria-label="Close confirmation" onClick={closeReview}><X size={18}/></button></div>
        <div className="eyebrow">REVIEW BEFORE APPLYING</div><h2 id="agent-confirm-title">Confirm this action?</h2>
        <p>{actionMessage.action.summary}</p>
        <div className="agentConfirmNote">This will use the existing Flight Desk workflow and be recorded under your account.</div>
        {actionError&&<div className="confirmError" role="alert">{actionError}</div>}
        <div className="confirmActions"><button type="button" disabled={executing} onClick={closeReview}>Cancel</button><button type="button" className="primary" disabled={executing} onClick={() => void confirmAction()}>{executing?<><LoaderCircle size={16}/> Applying…</>:<>Confirm action <Check size={16}/></>}</button></div>
      </section>
    </div>}
    </div>
    </aside>}
  </>;
}