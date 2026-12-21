// ☁️ 화면 ↔ 서버가 주고받는 모양 (D218). 서버 표 구조는 supabase/schema.sql
import type { Json } from "./merge";

export const TABLES = ["projects", "assets", "items", "boards", "user_settings"] as const; // 올리는 순서 (프로젝트가 먼저 있어야 연결돼요)
export type Table = (typeof TABLES)[number];

export type FileRef = { path: string; size: number; sum: string; type: string };
export type Files = Record<string, FileRef>;

/** 기기가 올리는 한 줄. base = 내가 아는 서버 번호 (처음이면 null) */
export type PushRow = { table: Table; id: string; base: number | null; data: Json; files?: Files; settings?: Json; links?: string[]; deleted?: boolean };
/** 서버에 있는 한 줄 */
export type ServerRow = { table: Table; id: string; rev: number; data: Json; files: Files; settings?: Json; links?: string[]; deleted: boolean; updatedAt: string; updatedBy: string | null };
export type PushResult = { table: Table; id: string; ok: true; rev: number; updatedAt: string } | { table: Table; id: string; ok: false; clash: ServerRow | null; why?: string };

export const PUSH_MAX_ROWS = 100;
export const PUSH_MAX_BYTES = 3_500_000; // Vercel이 받는 한 번 크기(4.5MB)보다 작게 [가정]
export const PULL_PAGE = 300;
export const ROW_MAX_BYTES = 2_000_000; // 한 줄 내용 (사진 · 파일은 따로)

export type Me = { configured: false } | { configured: true; user: null } | { configured: true; user: { id: string; email: string }; workspaceId: string };
