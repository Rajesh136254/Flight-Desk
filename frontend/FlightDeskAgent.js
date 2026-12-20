import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useRef, useState } from 'react';
import { Bot, Check, CircleAlert, LoaderCircle, Maximize2, MessageCircle, Minimize2, Send, ShieldCheck, Sparkles, X } from 'lucide-react';
const starterPrompts = [
    'What inspections need attention?',
    'Explain the inspection workflow',
    'What can I do in Flight Desk?',
];
export default function FlightDeskAgent({ actor, call, onActionComplete }) {
    const [open, setOpen] = useState(false);
    const [expanded, setExpanded] = useState(false);
    const [messages, setMessages] = useState([{ role: 'assistant', content: `Hello ${actor.name.split(' ')[0]}. Ask about the inspections and workflow available to your role.` }]);
    const [draft, setDraft] = useState('');
    const [pending, setPending] = useState(false);
    const [reviewing, setReviewing] = useState(null);
    const [executing, setExecuting] = useState(false);
    const [actionError, setActionError] = useState('');
    const threadRef = useRef(null);
    const isAdmin = actor.role === 'admin';
    useEffect(() => {
        threadRef.current?.scrollTo?.({ top: threadRef.current.scrollHeight, behavior: 'smooth' });
    }, [messages, pending]);
    async function sendMessage(value = draft) {
        const text = value.trim();
        if (!text || pending)
            return;
        const history = messages.slice(-8).map(({ role, content }) => ({ role, content }));
        setMessages(current => [...current, { role: 'user', content: text }]);
        setDraft('');
        setPending(true);
        try {
            const response = await call('/agent/chat', { method: 'POST', body: JSON.stringify({ message: text, history }) });
            setMessages(current => [...current, { role: 'assistant', content: response.reply, ...(response.action ? { action: response.action, actionState: 'pending' } : {}) }]);
        }
        catch (error) {
            const detail = error instanceof Error ? error.message : 'The agent could not answer. Try again.';
            setMessages(current => [...current, { role: 'assistant', content: detail, actionState: 'cancelled' }]);
        }
        finally {
            setPending(false);
        }
    }
    function closeReview() {
        if (reviewing === null || executing)
            return;
        setMessages(current => current.map((message, index) => index === reviewing ? { ...message, actionState: 'cancelled' } : message));
        setReviewing(null);
        setActionError('');
    }
    async function confirmAction() {
        if (reviewing === null || executing)
            return;
        const message = messages[reviewing];
        const proposal = message?.action;
        if (!proposal)
            return;
        setExecuting(true);
        setActionError('');
        try {
            if (proposal.type === 'raise_inspection') {
                await call(`/aircraft/${proposal.aircraft_id}/raise-inspection`, {
                    method: 'POST',
                    body: JSON.stringify({ hours: proposal.hours, schedule_id: proposal.schedule_id }),
                });
            }
            else if (proposal.type === 'assign_technician') {
                await call(`/jobs/${proposal.job_id}/assign`, {
                    method: 'POST',
                    body: JSON.stringify({ technician_id: proposal.technician_id }),
                });
            }
            else if (proposal.type === 'assign_qa') {
                await call(`/jobs/${proposal.job_id}/assign-qa`, {
                    method: 'POST',
                    body: JSON.stringify({ qa_id: proposal.qa_id }),
                });
            }
            setMessages(current => current.map((item, index) => index === reviewing ? { ...item, actionState: 'done' } : item));
            setReviewing(null);
            await onActionComplete();
        }
        catch (error) {
            setActionError(error instanceof Error ? error.message : 'Action failed. No changes were confirmed.');
        }
        finally {
            setExecuting(false);
        }
    }
    const actionMessage = reviewing === null ? null : messages[reviewing];
    useEffect(() => {
        if (!open)
            return;
        function closeOnEscape(event) {
            if (event.key === 'Escape' && reviewing === null)
                setOpen(false);
        }
        window.addEventListener('keydown', closeOnEscape);
        return () => window.removeEventListener('keydown', closeOnEscape);
    }, [open, reviewing]);
    return _jsxs(_Fragment, { children: [_jsx("button", { className: "agentLauncher", type: "button", title: "Open Flight Desk Agent", "aria-label": "Open Flight Desk Agent", "aria-expanded": open, onClick: () => setOpen(value => !value), children: _jsx(MessageCircle, { size: 23 }) }), open && _jsx("aside", { className: 'agentPanel' + (expanded ? ' expanded' : ''), "aria-label": "Flight Desk Agent chat", children: _jsxs("div", { className: "agentWorkspace", children: [_jsxs("div", { className: "agentHeader", children: [_jsxs("div", { className: "agentTitle", children: [_jsx("div", { className: "agentMark", children: _jsx(Bot, { size: 20 }) }), _jsxs("div", { children: [_jsx("div", { className: "eyebrow", children: "FLIGHT DESK ASSISTANT" }), _jsx("h1", { children: "Flight Desk Agent" })] })] }), _jsx("button", { className: "agentExpand", type: "button", title: expanded ? 'Restore chat size' : 'Expand chat', "aria-label": expanded ? 'Restore chat size' : 'Expand chat', onClick: () => setExpanded(value => !value), children: expanded ? _jsx(Minimize2, { size: 17 }) : _jsx(Maximize2, { size: 17 }) }), _jsx("button", { className: "agentClose", type: "button", title: "Close chat", "aria-label": "Close Flight Desk Agent", onClick: () => setOpen(false), children: _jsx(X, { size: 18 }) }), _jsxs("div", { className: "agentPrivacy", children: [_jsx(ShieldCheck, { size: 16 }), _jsx("span", { children: "Answers use your role-visible records. AI provider receives your message and this context." })] })] }), _jsxs("div", { className: "agentThread", ref: threadRef, "aria-live": "polite", "aria-label": "Conversation", children: [messages.map((message, index) => _jsxs("article", { className: 'agentMessage ' + message.role, children: [_jsx("div", { className: "agentMessageLabel", children: message.role === 'assistant' ? _jsxs(_Fragment, { children: [_jsx(Bot, { size: 14 }), " Flight Desk Agent"] }) : 'You' }), _jsx("p", { children: message.content }), message.action && _jsxs("div", { className: "agentProposal", children: [_jsx("div", { className: "agentProposalIcon", children: message.actionState === 'done' ? _jsx(Check, { size: 17 }) : message.actionState === 'cancelled' ? _jsx(X, { size: 17 }) : _jsx(Sparkles, { size: 17 }) }), _jsxs("div", { className: "agentProposalText", children: [_jsx("b", { children: message.actionState === 'done' ? 'Action completed' : message.actionState === 'cancelled' ? 'Action not run' : 'Proposed action' }), _jsx("span", { children: message.action.summary })] }), message.actionState === 'pending' && _jsx("button", { type: "button", onClick: () => { setReviewing(index); setActionError(''); }, children: "Review" })] })] }, index)), pending && _jsxs("div", { className: "agentThinking", children: [_jsx(LoaderCircle, { size: 16 }), " Checking your workspace\u2026"] }), messages.length === 1 && _jsx("div", { className: "agentPromptList", "aria-label": "Suggested questions", children: starterPrompts.map(prompt => _jsx("button", { type: "button", disabled: pending, onClick: () => void sendMessage(prompt), children: prompt }, prompt)) })] }), _jsxs("form", { className: "agentComposer", onSubmit: event => { event.preventDefault(); void sendMessage(); }, children: [_jsx("textarea", { "aria-label": "Message Flight Desk Agent", placeholder: "Ask about your visible inspections or the Flight Desk workflow", value: draft, maxLength: 2000, rows: 2, onChange: event => setDraft(event.target.value), onKeyDown: event => { if (event.key === 'Enter' && !event.shiftKey) {
                                        event.preventDefault();
                                        void sendMessage();
                                    } } }), _jsx("button", { className: "primary agentSend", type: "submit", disabled: pending || !draft.trim(), "aria-label": "Send message", title: "Send message", children: pending ? _jsx(LoaderCircle, { size: 17 }) : _jsx(Send, { size: 17 }) }), _jsxs("small", { children: ["Informational support only. Physical inspections and QA decisions stay with qualified staff.", !isAdmin && ' Administrative actions are Shop Incharge only.'] })] }), actionMessage?.action && _jsx("div", { className: "confirmBackdrop", role: "presentation", onMouseDown: event => { if (event.target === event.currentTarget)
                                closeReview(); }, children: _jsxs("section", { className: "confirmDialog agentConfirm", role: "dialog", "aria-modal": "true", "aria-labelledby": "agent-confirm-title", children: [_jsxs("div", { className: "confirmDialogHeader", children: [_jsx("span", { className: "confirmIcon", children: _jsx(CircleAlert, { size: 20 }) }), _jsx("button", { type: "button", className: "confirmClose", "aria-label": "Close confirmation", onClick: closeReview, children: _jsx(X, { size: 18 }) })] }), _jsx("div", { className: "eyebrow", children: "REVIEW BEFORE APPLYING" }), _jsx("h2", { id: "agent-confirm-title", children: "Confirm this action?" }), _jsx("p", { children: actionMessage.action.summary }), _jsx("div", { className: "agentConfirmNote", children: "This will use the existing Flight Desk workflow and be recorded under your account." }), actionError && _jsx("div", { className: "confirmError", role: "alert", children: actionError }), _jsxs("div", { className: "confirmActions", children: [_jsx("button", { type: "button", disabled: executing, onClick: closeReview, children: "Cancel" }), _jsx("button", { type: "button", className: "primary", disabled: executing, onClick: () => void confirmAction(), children: executing ? _jsxs(_Fragment, { children: [_jsx(LoaderCircle, { size: 16 }), " Applying\u2026"] }) : _jsxs(_Fragment, { children: ["Confirm action ", _jsx(Check, { size: 16 })] }) })] })] }) })] }) })] });
}
