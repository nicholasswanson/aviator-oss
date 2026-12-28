/** A fictional product model. No external account, payment or tracking calls. */
export const start = () => ({
  account: false, actor: 'guest', workspace: false, member: 'none',
  links: 0, clicks: 0, plan: 'free', overdue: false, scheduled: false,
  partners: false, invited: false, pending: 0, paid: 0, pauseUntil: null
})

const owner = s => s.actor === 'owner' && s.workspace
const authorized = s => s.actor !== 'guest' && s.workspace
const paidOwner = s => owner(s) && s.plan === 'paid'
const renews = s => owner(s) && ['trial', 'paid', 'paused'].includes(s.plan)

// One calendar month, capped at the last day of the next month.
function pauseEnd(date) {
  const end = new Date(`${date}T00:00:00Z`)
  if (!Number.isFinite(end.getTime()) || end.toISOString().slice(0,10) !== date) return null
  const day = end.getUTCDate()
  end.setUTCMonth(end.getUTCMonth()+2, 0)
  end.setUTCDate(Math.min(day, end.getUTCDate()))
  return end.toISOString().slice(0,10)
}

const resume = () => ({plan:'paid', pauseUntil:null})
const asOf = (s,date) => s.pauseUntil && date >= s.pauseUntil ? {...s,...resume()} : s

// The same guards govern playback and the actions offered in a fork.
const actions = {
  signup: ['signup', 'Sign up', 'Created an account',
    s => !s.account, () => ({account:true, actor:'owner'})],
  setup: ['setup', 'Create workspace', 'Set up a workspace',
    s => s.actor === 'owner' && !s.workspace, () => ({workspace:true})],
  logout: ['login', 'Sign out', 'Signed out',
    s => s.actor !== 'guest', () => ({actor:'guest'})],
  login: ['login', 'Sign in as owner', 'Signed in as the owner',
    s => s.account && s.actor === 'guest', () => ({actor:'owner'})],
  addMember: ['team', 'Invite a teammate', 'Invited a teammate',
    s => owner(s) && s.member === 'none', () => ({member:'invited'})],
  join: ['team', 'Accept as teammate', 'Joined as an invited teammate',
    s => s.member === 'invited' && s.actor === 'guest', () => ({member:'joined', actor:'member'})],
  memberLogin: ['login', 'Sign in as teammate', 'Signed in as a teammate',
    s => s.member === 'joined' && s.actor === 'guest', () => ({actor:'member'})],
  create: ['create', 'Create a link', 'Created a tracked link',
    authorized, s => ({links:s.links+1})],
  click: ['clicks', 'Simulate a click', 'Recorded a visitor click',
    s => authorized(s) && s.links > 0, s => ({clicks:s.clicks+1})],
  trial: ['trial', 'Start free trial', 'Started a free trial',
    (s, date) => owner(s) && s.plan === 'free' && date >= '2026-04-23', () => ({plan:'trial'})],
  upgrade: ['upgrade', 'Upgrade to paid', 'Upgraded to a paid plan',
    s => owner(s) && ['free','trial'].includes(s.plan) && !s.scheduled, () => ({plan:'paid'})],
  activate: ['program', 'Launch partner program', 'Launched a partner program',
    s => paidOwner(s) && !s.partners, () => ({partners:true})],
  invite: ['invite', 'Invite a partner', 'Invited a partner',
    s => paidOwner(s) && s.partners && !s.invited, () => ({invited:true})],
  accrue: ['commission', 'Record $80 commission', 'Earned an $80 partner commission',
    s => paidOwner(s) && s.partners && s.invited, s => ({pending:s.pending+80})],
  settle: ['payout', 'Pay balance', 'Paid outstanding commissions',
    s => owner(s) && s.pending > 0, s => ({pending:0, paid:s.paid+s.pending})],
  fail: ['payment', 'Simulate failed payment', 'Payment failed',
    s => paidOwner(s) && !s.overdue && !s.scheduled, () => ({overdue:true})],
  retry: ['payment', 'Retry payment', 'Recovered a failed payment',
    (s,date) => paidOwner(s) && s.overdue && date >= '2026-07-23', () => ({overdue:false})],
  schedule: ['cancel', 'Schedule cancellation', 'Scheduled cancellation at period end',
    (s,date) => renews(s) && !s.scheduled && (!s.overdue || date >= '2026-10-06'), () => ({scheduled:true})],
  pause: ['cancel', (_,date) => `Pause for one cycle (until ${pauseEnd(date)})`, 'Paused for one billing cycle',
    (s,date) => paidOwner(s) && !s.overdue && !s.scheduled && !s.pending && !!pauseEnd(date),
    (_,date) => ({plan:'paused', pauseUntil:pauseEnd(date)})],
  resume: ['cancel', s => `Resume now (automatic on ${s.pauseUntil})`, 'Resumed subscription',
    s => owner(s) && s.plan === 'paused' && !s.scheduled, resume],
  undo: ['cancel', 'Keep subscription', 'Reversed the cancellation request',
    s => renews(s) && s.scheduled, () => ({scheduled:false})],
  end: ['cancel', 'Reach period end', 'Subscription ended',
    s => renews(s) && s.scheduled, () => ({plan:'ended', scheduled:false, partners:false, invited:false, pauseUntil:null})],
  return: ['return', 'Reactivate plan', 'Reactivated a paid plan',
    s => owner(s) && s.plan === 'ended' && !s.overdue, () => ({plan:'paid'})],
  payDebt: ['payment', 'Settle invoice', 'Settled an overdue invoice',
    s => owner(s) && s.plan === 'ended' && s.overdue, () => ({overdue:false})]
}

export function options(state, date) {
  state = asOf(state, date)
  return Object.entries(actions)
    .filter(([,action]) => action[3](state, date))
    .map(([type,[goal,title,label]]) => ({type, goal, title:typeof title === 'function' ? title(state,date) : title, label}))
}

export function next(state, {type,date}) {
  state = asOf(state, date)
  if (!Object.hasOwn(actions,type) || !actions[type][3](state,date)) throw new Error('Action unavailable')
  return {...state,...actions[type][4](state,date)}
}

export function replay(events, date) {
  return asOf(events.filter(event => event.date <= date).reduce(next, start()), date)
}
