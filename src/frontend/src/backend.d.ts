import type { Principal } from "@icp-sdk/core/principal";
export interface Some<T> {
    __kind__: "Some";
    value: T;
}
export interface None {
    __kind__: "None";
}
export type Option<T> = Some<T> | None;
export class ExternalBlob {
    getBytes(): Promise<Uint8Array<ArrayBuffer>>;
    getDirectURL(): string;
    static fromURL(url: string): ExternalBlob;
    static fromBytes(blob: Uint8Array<ArrayBuffer>): ExternalBlob;
    withUploadProgress(onProgress: (percentage: number) => void): ExternalBlob;
}
export interface TransformationOutput {
    status: bigint;
    body: Uint8Array;
    headers: Array<http_header>;
}
export interface TransformationInput {
    context: Uint8Array;
    response: http_request_result;
}
export interface ExtractionSession {
    id: bigint;
    status: SessionStatus;
    createdAt: bigint;
    fileBlob: ExternalBlob;
    mimeType: string;
    extractedText: string;
    filename: string;
    updatedAt: bigint;
    confidence: number;
    correctedText: string;
}
export interface http_header {
    value: string;
    name: string;
}
export interface http_request_result {
    status: bigint;
    body: Uint8Array;
    headers: Array<http_header>;
}
export enum SessionStatus {
    pending = "pending",
    complete = "complete",
    processing = "processing",
    failed = "failed"
}
export interface backendInterface {
    createExtractionSession(fileBlob: ExternalBlob, filename: string, mimeType: string): Promise<bigint>;
    deleteSession(id: bigint): Promise<boolean>;
    getSession(id: bigint): Promise<ExtractionSession | null>;
    listSessions(limit: bigint): Promise<Array<ExtractionSession>>;
    saveCorrectedText(id: bigint, correctedText: string): Promise<boolean>;
    transform(input: TransformationInput): Promise<TransformationOutput>;
}
