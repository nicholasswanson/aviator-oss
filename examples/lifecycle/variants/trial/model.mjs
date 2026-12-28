/** A fictional product model. No external account, payment or tracking calls. */
export const start = () => ({
  account: false, actor: 'guest', workspace: false, member: 'none',
  links: 0, clicks: 0, plan: 'free', trialEndsOn: null, overdue: false, scheduled: false,
  partners: false, invited: false, pending: 0, paid: 0
})

const owner = s => s.actor === 'owner' && s.workspace
const authorized = s => s.actor !== 'guest' && s.workspace
const paidOwner = s => owner(s) && s.plan === 'paid'
const renews = s => owner(s) && ['trial', 'paid'].includes(s.plan)

// Dates are UTC calendar days. Keep the expiry on free accounts to prevent a second trial.
const addDays = (date, days) => new Date(Date.parse(date)+days*86400000).toISOString().slice(0,10)
const expiredTrial = {plan:'free', scheduled:false}
const asOf = (s,date) => s.plan === 'trial' && date >= s.trialEndsOn ? {...s,...expiredTrial} : s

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
    (s,date) => owner(s) && s.plan === 'free' && !s.trialEndsOn && date >= '2026-04-23' && Number.isFinite(Date.parse(date)),
    (_,date) => ({plan:'trial', trialEndsOn:addDays(date,14)})],
  upgrade: ['upgrade', 'Upgrade to paid', 'Upgraded to a paid plan',
    s => owner(s) && ['free','trial'].includes(s.plan) && !s.scheduled, () => ({plan:'paid', trialEndsOn:null})],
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
  undo: ['cancel', 'Keep subscription', 'Reversed the cancellation request',
    s => renews(s) && s.scheduled, () => ({scheduled:false})],
  end: ['cancel', 'Reach period end', 'Subscription ended',
    s => renews(s) && s.scheduled, s => s.plan === 'trial' ? expiredTrial : {plan:'ended', scheduled:false, partners:false, invited:false}],
  return: ['return', 'Reactivate plan', 'Reactivated a paid plan',
    s => owner(s) && s.plan === 'ended' && !s.overdue, () => ({plan:'paid'})],
  payDebt: ['payment', 'Settle invoice', 'Settled an overdue invoice',
    s => owner(s) && s.plan === 'ended' && s.overdue, () => ({overdue:false})]
}

export function options(state, date) {
  state = asOf(state, date)
  const deciding = state.plan === 'trial' && state.trialEndsOn && date >= addDays(state.trialEndsOn,-3)
  return Object.entries(actions)
    .filter(([,action]) => action[3](state, date))
    .map(([type,[goal,title,label]]) => {
      if (deciding && type === 'upgrade') title = `Choose paid now (trial ends ${state.trialEndsOn})`
      if (deciding && type === 'schedule') title = `Decline renewal (free from ${state.trialEndsOn})`
      return {type, goal, title, label}
    })
}

export function next(state, {type,date}) {
  state = asOf(state, date)
  if (!Object.hasOwn(actions,type) || !actions[type][3](state,date)) throw new Error('Action unavailable')
  return {...state,...actions[type][4](state,date)}
}

export function replay(events, date) {
  return asOf(events.filter(event => event.date <= date).reduce(next, start()), date)
}
