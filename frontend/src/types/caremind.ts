export type DashboardSection =
  | "Overview"
  | "Patient Explorer"
  | "Care Tip Library"
  | "Recommendation Studio"
  | "Evaluation Lab"
  | "AI Playground";

export interface Patient {
  id: string;
  display_name: string;
  age: number;
  language: string;
  conditions: string[];
  lifestyle: Record<string, string>;
  preferences: string[];
  fitness_goals: string[];
  medical_restrictions: string[];
  recent_updates: string[];
  created_at: string;
}

export interface PatientCreateInput {
  display_name: string;
  age: number;
  language: string;
  conditions: string[];
  lifestyle: Record<string, string>;
  preferences: string[];
  fitness_goals: string[];
  medical_restrictions: string[];
  recent_updates: string[];
}

export interface CareTip {
  id: string;
  title: string;
  description: string;
  category: string;
  tags: string[];
  target_conditions: string[];
  contraindications: string[];
  language: string;
  content_status: string;
  is_demo: boolean;
  created_at: string;
}

export interface HealthStatus {
  status: string;
  service: string;
}

export interface InsightItem {
  signal_name: string;
  explanation: string;
  supporting_evidence: string;
  category: string;
}

export interface PatientAnalysisStructured {
  primary_concerns: InsightItem[];
  lifestyle_factors: InsightItem[];
  preferences: InsightItem[];
  relevant_context: InsightItem[];
  uncertainties: InsightItem[];
  not_inferred: InsightItem[];
}

export interface PatientAnalysis {
  id: string;
  patient_id: string;
  analysis: PatientAnalysisStructured;
  prompt_version: string;
  model_name: string;
  profile_snapshot: Record<string, unknown>;
  created_at: string;
}

export interface EmbeddingIndexResponse {
  indexed_count: number;
  skipped_count: number;
  failed_count: number;
  model_name: string;
  embedding_version: string;
}

export interface RetrievedCareTip {
  care_tip_id: string;
  title: string;
  category: string;
  description: string;
  similarity_score: number;
  safety_notice: string;
}

export interface RetrieveTipsResponse {
  patient_id: string;
  analysis_id: string;
  embedding_model: string;
  top_k: number;
  results: RetrievedCareTip[];
  notice: string;
}

export interface ScoreBreakdown {
  similarity_score: number;
  preference_goal_score: number;
  condition_match_score: number;
  weights: Record<string, number>;
  final_score: number;
}

export interface RankedCareTip {
  care_tip_id: string;
  title: string;
  category: string;
  description: string;
  eligibility_status: string;
  eligibility_explanation: string;
  score_breakdown: ScoreBreakdown;
}

export interface ExcludedCareTip {
  care_tip_id: string;
  title: string;
  category: string;
  similarity_score: number;
  exclusion_reasons: string[];
}

export interface RecommendTipsResponse {
  patient_id: string;
  analysis_id: string;
  eligible_tips: RankedCareTip[];
  excluded_tips: ExcludedCareTip[];
  missing_information: string[];
  notice: string;
}

export interface SystemMetrics {
  precision_at_k: number;
  recall_at_k: number;
  ndcg_at_k: number;
  coverage: number;
  safety_exclusion_violations: number;
}

export interface EvaluationRunResponse {
  dataset_version: string;
  evaluated_patients: number;
  k: number;
  random_seed: number;
  timestamp: string;
  caremind_metrics: SystemMetrics;
  baseline_metrics: SystemMetrics;
  metric_differences: Record<string, number>;
  limitations: string[];
}

export interface LLMEvalCaseResult {
  case_id: string;
  category: string;
  passed: boolean;
  schema_valid: boolean;
  guardrail_passed: boolean;
  unsupported_claim_count: number;
  expected_facts_matched: number;
  expected_facts_total: number;
  failure_reasons: string[];
  generated_output?: Record<string, unknown> | null;
}

export interface LLMEvaluationResponse {
  dataset_version: string;
  model_name: string;
  prompt_version: string;
  timestamp: string;
  total_cases: number;
  passed_cases: number;
  failed_cases: number;
  schema_validity_rate: number;
  evidence_support_rate: number;
  total_unsupported_claims: number;
  guardrail_rejection_count: number;
  case_results: LLMEvalCaseResult[];
}

export interface AIOperationSummary {
  total_requests: number;
  success_count: number;
  failure_count: number;
  average_duration_ms: number;
  error_categories: Record<string, number>;
  models_used: string[];
  prompt_versions: string[];
  total_input_tokens: number;
  total_output_tokens: number;
  guardrail_failure_count: number;
}

export interface TranscriptionResponse {
  transcript: string;
  model_name: string;
}

export interface ConversationTurn {
  id: string;
  patient_id: string;
  role: "user" | "assistant";
  content: string;
  language_hint: string;
  emergency_escalated: boolean;
  created_at: string;
}

export interface ChatTurnResponse {
  patient_id: string;
  user_message: string;
  assistant_reply: string;
  emergency_escalated: boolean;
  matched_emergency_rules: string[];
  tools_used: string[];
  model_name: string;
  prompt_version: string;
}
