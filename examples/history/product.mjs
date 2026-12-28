// A reviewed product vocabulary. Prefixes refer to Next.js paths with route groups removed.
// Keeping the rules here makes an unmatched page visible without guessing what it does.
const area=(id,name,goals)=>({id,name,goals:goals.split(' ')})
export const hub="workspace"
export const productAreas=[
  area('accounts','Accounts','signup login'),
  area('workspace','Workspace','setup choose team'),
  area('links','Links','create filter'),
  area('analytics','Analytics','clicks reports'),
  area('partners','Partners','program invite'),
  area('payouts','Payouts','commission payout'),
  area('billing','Billing','trial upgrade payment cancel return')
]
const goal=(topic,name,outcome,paths,from=0)=>({topic,name,outcome,paths:paths.split(' '),from})
export const goals={
  signup:goal('Sign up','Create an account','A new customer registers an account before creating a workspace.','register'),
  login:goal('Sign in','Return to an account','An existing member signs in or recovers a forgotten password.','login auth/reset-password forgot-password auth/saml account/settings/security'),
  setup:goal('Setup','Configure a workspace','An owner sets up a workspace and configures the domain for links.','onboarding/workspace onboarding/welcome onboarding/domain workspaces'),
  choose:goal('Products','Choose a starting product','An owner chooses between links and a partner program during setup.','onboarding/products onboarding/program onboarding/success',1),
  team:goal('Members','Invite and manage teammates','Owners assign access. An invited person joins the right workspace with the intended role.','invites [slug]/invite [slug]/settings/members'),
  create:goal('Create links','Create a tracked link','A member sets a destination and shares a link on the intended domain.','[slug]/links$ [slug]/links/[...link] [slug]/links/domains'),
  filter:goal('Find links','Find a link in a collection','A member narrows a large collection by folder, domain or tag.','[slug]/links$ [slug]/links/tags [slug]/links/folders'),
  clicks:goal('Link activity','Understand the first click','A team can tell when a visitor has used its link and inspect subsequent activity.','[slug]/analytics [slug]/events [slug]/links/analytics [slug]/links/events share'),
  reports:goal('Partner reports','Understand partner performance','A program manager can see activity linked to the partner program.','[slug]/program/analytics [slug]/program/events'),
  program:goal('Launch','Set up a partner program','A team establishes rewards and starts a partner program.','[slug]/program$ [slug]/program/groups onboarding/program'),
  invite:goal('Recruit','Invite and approve partners','A manager finds partners, invites them and reviews applicants.','[slug]/program/network [slug]/program/partners$ [slug]/program/partners/applications'),
  commission:goal('Commissions','Review earned commissions','The team can identify what it owes and check which commissions are eligible.','[slug]/program/commissions'),
  payout:goal('Pay partners','Settle partner balances','A manager reviews the outstanding balance and confirms which partners get paid.','[slug]/program/payouts [slug]/program/partners/[partnerId]/payouts'),
  trial:goal('Free trial','Try a paid plan','An eligible workspace can start a trial and decide whether to pay for continued access.','onboarding/plan [slug]/settings/billing/upgrade',4),
  upgrade:goal('Upgrade','Move to a paid plan','A workspace chooses its plan and the owner confirms the price.','onboarding/plan [slug]/settings/billing/upgrade'),
  payment:goal('Invoices','Manage invoices and payments','A billing administrator checks invoices and payment status.','[slug]/settings/billing/invoices [slug]/settings/billing$'),
  cancel:goal('Cancel','Stop a subscription','A billing administrator requests cancellation at the end of the current period.','[slug]/settings/billing$'),
  return:goal('Resume','Keep or restore paid access','An owner checks how to keep a plan or purchase access again after expiry.','[slug]/settings/billing$ [slug]/settings/billing/upgrade')
}
const route=(id,name,outcome,keys,from=0)=>({id,name,outcome,keys:keys.split(' '),from})
export const journeys=[
  route('first','From signup to the first click','A new team knows its first shared link reached someone.','signup setup create clicks'),
  route('join','Bring a teammate into the workspace','A returning person joins the intended team and finds the right links.','login team filter'),
  route('measure','Understand link performance','A member locates the right links and checks what happened after sharing.','login filter clicks'),
  route('convert','From trial to a paid workspace','An owner can evaluate a plan and understand when payment starts.','setup trial upgrade payment',4),
  route('expand','Add a partner program to Links','A team with working links expands to a second product and recruits partners.','create upgrade program invite reports'),
  route('settle','From a referral to a paid partner','A team can trace the referral, confirm the commission and pay its partner.','reports commission payout payment'),
  route('recover','Resolve a failed payment','A billing administrator returns and checks the unpaid invoice.','login payment'),
  route('leave','Cancel with partners still owed','An owner can understand what happens to outstanding earnings after cancellation.','payment cancel commission payout'),
  route('resume','Return after cancellation','The returning owner checks the status and resumes or buys a new plan.','cancel login return')
]
// Only carry forward information after its supporting checkpoint.
export const changes=[
  [1,'first',{keys:['signup','setup','choose','create','clicks']}],
  [2,'payout',{outcome:'A manager can confirm eligible payouts together and check their combined amount.'}],
  [5,'trial',{outcome:'An owner can switch plans during a trial and check the price before paying.'}],
  [7,'trial',{outcome:'The trial offer now depends on email and workspace eligibility. An eligible owner can switch plans before paying.'}],
  [8,'filter',{outcome:'People in large workspaces can filter by tag or domain even if totals are omitted.'}],
  [9,'payout',{outcome:'A manager can confirm eligible payouts together or export a filtered list for reconciliation.'}],
  [10,'invite',{outcome:'Managers can personalize the invitation and then review partner applications.'}],
  [11,'team',{outcome:'An invited person can see why joining failed. An owner assigns the level of access.'}],
  [12,'reports',{outcome:'A program manager can see program-specific events separately from link activity.'}],
  [13,'payment',{topic:'Retry payment',outcome:'A billing administrator can open an outstanding subscription invoice and retry payment.'}],
  [13,'recover',{outcome:'A billing administrator checks the unpaid invoice and tries payment again.'}],
  [15,'cancel',{outcome:'A billing administrator must supply a reason and comment to schedule cancellation at period end.'}],
  [17,'cancel',{outcome:'The server accepts active, trial and overdue subscriptions for cancellation. Check how a customer with an unpaid invoice reaches the action.'}]
]
