/** A fictional product model. No external account, payment or tracking calls. */
export const start = () => ({
  account: false, actor: 'guest', workspace: false, member: 'none',
  links: 0, clicks: 0, plan: 'free', overdue: false, scheduled: false,
  partners: false, invited: false, pending: 0, paid: 0, reviewedPayout: null
})

const owner = s => s.actor === 'owner' && s.workspace
const authorized = s => s.actor !== 'guest' && s.workspace
const paidOwner = s => owner(s) && s.plan === 'paid'
const renews = s => owner(s) && ['trial', 'paid'].includes(s.plan)

// Commission amounts are whole dollars. Ending a plan leaves earned funds intact.
export function receivableSummary(s) {
  return {earned: s.paid + s.pending, outstanding: s.pending, paid: s.paid}
}

const canPay = s => owner(s) && s.pending > 0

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
  reviewPayout: ['payout', 'Review full balance', 'Reviewed outstanding commissions',
    s => canPay(s) && s.reviewedPayout === null, s => ({reviewedPayout:s.pending})],
  confirmPayout: ['payout', 'Confirm full payout', 'Paid outstanding commissions',
    s => canPay(s) && s.reviewedPayout === s.pending, s => ({pending:0, paid:s.paid+s.pending})],
  fail: ['payment', 'Simulate failed payment', 'Payment failed',
    s => paidOwner(s) && !s.overdue && !s.scheduled, () => ({overdue:true})],
  retry: ['payment', 'Retry payment', 'Recovered a failed payment',
    (s,date) => paidOwner(s) && s.overdue && date >= '2026-07-23', () => ({overdue:false})],
  schedule: ['cancel', 'Schedule cancellation', 'Scheduled cancellation at period end',
    (s,date) => renews(s) && !s.scheduled && (!s.overdue || date >= '2026-10-06'), () => ({scheduled:true})],
  undo: ['cancel', 'Keep subscription', 'Reversed the cancellation request',
    s => renews(s) && s.scheduled, () => ({scheduled:false})],
  end: ['cancel', 'Reach period end', 'Subscription ended',
    s => renews(s) && s.scheduled, () => ({plan:'ended', scheduled:false, partners:false, invited:false})],
  return: ['return', 'Reactivate plan', 'Reactivated a paid plan',
    s => owner(s) && s.plan === 'ended' && !s.overdue, () => ({plan:'paid'})],
  payDebt: ['payment', 'Settle invoice', 'Settled an overdue invoice',
    s => owner(s) && s.plan === 'ended' && s.overdue, () => ({overdue:false})]
}

export function options(state, date) {
  return Object.entries(actions)
    .filter(([,action]) => action[3](state, date))
    .map(([type,[goal,title,label]]) => ({
      type, goal, title: goal === 'payout' ? `${title} ($${state.pending})` : title, label
    }))
}

export function next(state, {type,date}) {
  if (!Object.hasOwn(actions,type) || !actions[type][3](state,date)) throw new Error('Action unavailable')
  // Only the immediate next step can confirm a review. A change of actor or
  // balance discards it, and a second confirmation cannot pay again.
  return {...state,reviewedPayout:null,...actions[type][4](state)}
}

export function replay(events, date) {
  return events.filter(event => event.date <= date).reduce((state, event) => {
    // Legacy histories recorded a completed payout as one settle event.
    // New callers must use reviewPayout then confirmPayout through next().
    if (event.type === 'settle') {
      return next(next(state, {type:'reviewPayout'}), {type:'confirmPayout'})
    }
    return next(state, event)
  }, start())
}
