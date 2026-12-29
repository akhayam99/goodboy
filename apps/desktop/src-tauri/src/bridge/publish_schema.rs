use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Tone {
    Success,
    Info,
    Warning,
    Danger,
    Primary,
    Unread,
    Merged,
    Draft,
    Neutral,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum StatusMarkState {
    Running,
    Merging,
    Queued,
    Question,
    Approval,
    Budget,
    Alert,
    Ready,
    Failed,
    Done,
    Merged,
    Approved,
    Closed,
    Stopped,
    Skipped,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "lowercase")]
pub enum StatusMark {
    State { state: StatusMarkState },
    Dot { tone: Tone },
    Count { tone: Tone, text: String },
    Empty,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum SessionStage {
    Attention,
    Running,
    Review,
    Building,
    Done,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum AttentionReason {
    AgentError,
    PushFailed,
    OpenQuestion,
    FixNeedsYou,
    FixCouldntFix,
    UnreadReply,
    CiFailed,
    ChangesRequested,
    PrQueued,
    PrApproved,
    NeedsApproval,
    PlanApproval,
    RunStopped,
    RunPausedAtLimit,
    RunWaitsForGo,
    AutoNeedsYou,
    SlackReplyWaiting,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum MergeMethod {
    Squash,
    Merge,
    Rebase,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum TaskProvider {
    Linear,
    Sentry,
    Gitlab,
    Jira,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OfferedAmount {
    pub amount: f64,
    pub text: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum AlwaysRuleScope {
    Workspace,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AlwaysRule {
    pub scope: AlwaysRuleScope,
    pub label: String,
    pub pattern: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "lowercase")]
pub enum Decision {
    #[serde(rename_all = "camelCase")]
    Question {
        action_id: String,
        question_id: String,
        version: String,
        text: String,
        options: Vec<String>,
        recommended: Option<String>,
    },
    #[serde(rename_all = "camelCase")]
    Plan {
        action_id: String,
        plan_id: String,
        plan_version: i64,
        summary: String,
        steps: Vec<String>,
        touches: Vec<String>,
        request_changes_action_id: String,
    },
    #[serde(rename_all = "camelCase")]
    Permission {
        action_id: String,
        agent_id: String,
        request_id: String,
        input_hash: String,
        tool_name: String,
        input_summary: String,
        command: String,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        always_rule: Option<AlwaysRule>,
    },
    #[serde(rename_all = "camelCase")]
    Limit {
        action_id: String,
        run_id: String,
        current_limit: f64,
        current_limit_text: String,
        offers: Vec<OfferedAmount>,
    },
    #[serde(rename_all = "camelCase")]
    Slack {
        action_id: String,
        draft_id: String,
        version: String,
        draft: String,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        verb: Option<String>,
    },
    #[serde(rename_all = "camelCase")]
    Run {
        action_id: String,
        run_id: String,
        seen_state: RunState,
        stop_action_id: Option<String>,
    },
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Meta {
    pub epoch: i64,
    pub seq: i64,
    pub generated_at: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LeadProposalOption {
    pub key: String,
    pub label: String,
    pub role: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub action_id: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LeadProposal {
    pub delegation_id: String,
    pub version: String,
    pub role: String,
    pub title: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub task: Option<String>,
    pub options: Vec<LeadProposalOption>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub not_now_action_id: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LeadAsk {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub question: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub proposal: Option<LeadProposal>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NeedsYouRow {
    pub id: String,
    pub workspace_id: String,
    pub session_id: String,
    pub session_ref: Option<String>,
    pub goal: String,
    pub reason: AttentionReason,
    pub tone: Tone,
    pub mark: StatusMark,
    pub words: String,
    pub waiting_text: Option<String>,
    pub since: Option<String>,
    pub decision: Option<Decision>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub ask: Option<LeadAsk>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NeedsYouWorkspace {
    pub workspace_id: String,
    pub name: String,
    pub move_count: i64,
    pub session_count: i64,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LimitChip {
    pub provider_label: String,
    pub left_text: String,
    pub tone: Tone,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NeedsYouChips {
    pub spend_today: Option<String>,
    pub limits: Vec<LimitChip>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NeedsYouProjection {
    #[serde(flatten)]
    pub meta: Meta,
    pub chips: NeedsYouChips,
    pub move_count: i64,
    pub session_count: i64,
    pub workspaces: Vec<NeedsYouWorkspace>,
    pub rows: Vec<NeedsYouRow>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionRow {
    pub id: String,
    pub workspace_id: String,
    pub r#ref: Option<String>,
    pub goal: String,
    pub stage: SessionStage,
    pub mark: StatusMark,
    pub words: Option<String>,
    pub tone: Option<Tone>,
    pub reason: Option<AttentionReason>,
    pub waiting_text: Option<String>,
    pub branch: Option<String>,
    pub project_names: Vec<String>,
    pub pr_number: Option<i64>,
    pub cost_text: Option<String>,
    pub updated_at: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionLane {
    pub stage: SessionStage,
    pub title: String,
    pub count: i64,
    pub rows: Vec<SessionRow>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionsProjection {
    #[serde(flatten)]
    pub meta: Meta,
    pub workspace_id: String,
    pub lanes: Vec<SessionLane>,
    pub train: Option<TrainOffer>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionFact {
    pub label: String,
    pub value: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionNotice {
    pub id: String,
    pub tone: Tone,
    pub text: String,
    pub is_mac_only: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LineTarget {
    pub kind: LineTargetKind,
    pub id: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum LineTargetKind {
    Agent,
    Run,
    PullRequest,
    Decision,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionLine {
    pub id: String,
    pub mark: StatusMark,
    pub text: String,
    pub at: Option<String>,
    pub role: Option<String>,
    pub target: Option<LineTarget>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub title: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub summary: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionProject {
    pub name: String,
    pub branch: Option<String>,
    pub pr_number: Option<i64>,
    pub pr_state: String,
    pub pr_tone: Tone,
    pub additions: Option<i64>,
    pub deletions: Option<i64>,
    pub run_count: i64,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum SessionArtifactKind {
    Plan,
    Report,
    Wireframe,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionArtifactRow {
    pub id: String,
    pub title: String,
    pub kind: SessionArtifactKind,
    pub role: Option<String>,
    pub version: i64,
    pub updated_at: Option<String>,
    pub comment_count: i64,
    pub is_awaiting_approval: bool,
    pub approve_action_id: Option<String>,
    pub body: Option<String>,
    pub is_body_cut: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum SessionQuestionState {
    Open,
    Answered,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionQuestionRow {
    pub id: String,
    pub state: SessionQuestionState,
    pub text: String,
    pub options: Vec<String>,
    pub recommended: Option<String>,
    pub asked_by: Option<String>,
    pub since: String,
    pub answer: Option<String>,
    pub answered_at: Option<String>,
    pub answer_action_id: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionCounts {
    pub runs: i64,
    pub artifacts: i64,
    pub open_questions: i64,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionProjection {
    #[serde(flatten)]
    pub meta: Meta,
    pub workspace_id: String,
    pub session_id: String,
    pub r#ref: Option<String>,
    pub goal: String,
    pub short_name: String,
    pub stage: SessionStage,
    pub mark: StatusMark,
    pub facts: Vec<SessionFact>,
    pub notices: Vec<SessionNotice>,
    pub needs_you: Vec<NeedsYouRow>,
    pub now: Vec<SessionLine>,
    pub next: Vec<SessionLine>,
    pub projects: Vec<SessionProject>,
    pub activity: Vec<SessionLine>,
    pub pull_request_number: Option<i64>,
    pub decisions: Vec<String>,
    pub summary: Option<String>,
    pub artifacts: Vec<SessionArtifactRow>,
    pub questions: Vec<SessionQuestionRow>,
    pub counts: SessionCounts,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum RunState {
    Running,
    Paused,
    Waiting,
    Stopped,
    Done,
    Failed,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum AgentState {
    Running,
    Waiting,
    Stopped,
    Done,
    Failed,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RunLimit {
    pub amount: f64,
    pub text: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentRow {
    pub agent_id: String,
    pub name: String,
    pub role: String,
    pub is_lead: bool,
    pub model: Option<String>,
    pub spend_text: Option<String>,
    pub time_text: Option<String>,
    pub stop_action_id: Option<String>,
    pub stop_tree_action_id: Option<String>,
    pub continue_action_id: Option<String>,
    pub send_action_id: String,
    pub mark: StatusMark,
    pub state: AgentState,
    pub words: String,
    pub can_stop: bool,
    pub can_continue: bool,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RunRow {
    pub run_id: String,
    pub title: String,
    pub mark: StatusMark,
    pub state: RunState,
    pub words: String,
    pub spend_text: Option<String>,
    pub stop_action_id: Option<String>,
    pub continue_action_id: Option<String>,
    pub limit: Option<RunLimit>,
    pub can_stop: bool,
    pub can_continue: bool,
    pub agents: Vec<AgentRow>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RunsProjection {
    #[serde(flatten)]
    pub meta: Meta,
    pub workspace_id: String,
    pub session_id: String,
    pub runs: Vec<RunRow>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum PullRequestPhase {
    Draft,
    Open,
    Approved,
    Queued,
    Merged,
    Closed,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum CheckState {
    Passing,
    Failing,
    Running,
    Skipped,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CheckRow {
    pub name: String,
    pub state: CheckState,
    pub mark: StatusMark,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReviewRow {
    pub author: String,
    pub words: String,
    pub mark: StatusMark,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MergeReadiness {
    pub is_mergeable: bool,
    pub reason: Option<String>,
    pub caveats: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TrainEntry {
    pub session_id: String,
    pub pr_number: i64,
    pub head_sha: String,
    pub title: String,
    pub repo: String,
    pub reason: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum TrainPhase {
    Running,
    Done,
    Halted,
    Stopped,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum TrainStep {
    Merging,
    Updating,
    Waiting,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum TrainCarState {
    Queued,
    Merging,
    Updating,
    Waiting,
    Merged,
    Stopped,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TrainCar {
    pub session_id: String,
    pub pr_number: i64,
    pub state: TrainCarState,
    pub mark: StatusMark,
    pub line: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TrainStatus {
    pub train_id: String,
    pub phase: TrainPhase,
    pub index: i64,
    pub merged: i64,
    pub total: i64,
    pub step: TrainStep,
    pub line: String,
    pub cars: Vec<TrainCar>,
    pub stop_reason: Option<String>,
    pub is_with_lead: bool,
    pub is_stop_requested: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TrainOffer {
    pub action_id: String,
    pub is_busy: bool,
    pub method: MergeMethod,
    pub order_line: String,
    pub entries: Vec<TrainEntry>,
    pub status: Option<TrainStatus>,
    pub stop_action_id: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PullRequestProjection {
    #[serde(flatten)]
    pub meta: Meta,
    pub workspace_id: String,
    pub session_id: String,
    pub number: i64,
    pub title: String,
    pub url: String,
    pub phase: PullRequestPhase,
    pub head_sha: String,
    pub base_branch: String,
    pub head_branch: String,
    pub checks: Vec<CheckRow>,
    pub reviews: Vec<ReviewRow>,
    pub readiness: MergeReadiness,
    pub methods: Vec<MergeMethod>,
    pub merge_action_id: Option<String>,
    pub changed_files: Option<i64>,
    pub additions: Option<i64>,
    pub deletions: Option<i64>,
    pub commit_count: Option<i64>,
    pub review_comments: i64,
    pub train: Option<TrainOffer>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TaskRow {
    pub id: String,
    pub provider: TaskProvider,
    pub key: String,
    pub title: String,
    pub words: String,
    pub session_id: Option<String>,
    pub can_start: bool,
    pub description: Option<String>,
    pub assignee: Option<String>,
    pub state_label: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StartProject {
    pub id: String,
    pub name: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum StartKind {
    Lead,
    LeadPlan,
    AgentScout,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum SessionAccess {
    ReadOnly,
    AskFirst,
    EditsAllowed,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StartKindChoice {
    pub start_kind: StartKind,
    pub preset_id: Option<String>,
    pub label: String,
    pub has_limit: bool,
    pub has_stops: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum StartStops {
    EveryStep,
    AfterPlan,
    Never,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StartStopsChoice {
    pub stops: StartStops,
    pub label: String,
    pub promise: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StartAccessChoice {
    pub access: SessionAccess,
    pub label: String,
    pub promise: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StartOffer {
    pub action_id: String,
    pub is_permitted: bool,
    pub projects: Vec<StartProject>,
    pub kinds: Vec<StartKindChoice>,
    pub access_choices: Vec<StartAccessChoice>,
    pub default_access: SessionAccess,
    pub stops_choices: Vec<StartStopsChoice>,
    pub default_stops: StartStops,
    pub limit_amounts: Vec<f64>,
    pub default_limit_usd: Option<f64>,
    pub max_goal_length: i64,
    pub remaining_today: i64,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TasksProjection {
    #[serde(flatten)]
    pub meta: Meta,
    pub workspace_id: String,
    pub count: i64,
    pub rows: Vec<TaskRow>,
    pub start: Option<StartOffer>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatRow {
    pub id: String,
    pub title: String,
    pub label: String,
    pub preview: Option<String>,
    pub updated_at: String,
    pub message_count: i64,
    pub is_busy: bool,
    pub is_pinned: bool,
    pub send_action_id: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatsProjection {
    #[serde(flatten)]
    pub meta: Meta,
    pub workspace_id: String,
    pub chats: Vec<ChatRow>,
    pub create_action_id: String,
}
