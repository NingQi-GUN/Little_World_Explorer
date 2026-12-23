// 共享类型定义
export interface SourceRef { id: string; topic?: string; source?: string; }
export interface CardLike { id: string; topic?: string; source?: string; }
export interface KnowledgeCard extends CardLike { id: string; topic: string; kid?: string; fact?: string; confidence?: string; }
export type EscFn = (text: string) => string;
