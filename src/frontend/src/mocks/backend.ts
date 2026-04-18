import type { backendInterface, ExtractionSession, ExternalBlob } from "../backend";
import { SessionStatus } from "../backend";

const sampleBlob = {
  getBytes: async () => new Uint8Array(),
  getDirectURL: () => "https://example.com/sample.jpg",
  withUploadProgress: (onProgress: (p: number) => void) => sampleBlob,
} as unknown as ExternalBlob;

const sampleSessions: ExtractionSession[] = [
  {
    id: BigInt(1),
    status: SessionStatus.complete,
    createdAt: BigInt(Date.now() - 3600000),
    updatedAt: BigInt(Date.now() - 1800000),
    fileBlob: sampleBlob,
    mimeType: "image/jpeg",
    filename: "invoice-2024.jpg",
    extractedText:
      "INVOICE #2024-001\n\nBill To: Acme Corporation\n123 Business Street\nNew York, NY 10001\n\nDate: January 15, 2024\nDue Date: February 15, 2024\n\nDescription: Professional Services\nAmount: $5,250.00\n\nSubtotal: $5,000.00\nTax (5%): $250.00\nTotal Due: $5,250.00\n\nPayment Terms: Net 30\nThank you for your business!",
    confidence: 0.97,
    correctedText: "",
  },
  {
    id: BigInt(2),
    status: SessionStatus.complete,
    createdAt: BigInt(Date.now() - 7200000),
    updatedAt: BigInt(Date.now() - 3600000),
    fileBlob: sampleBlob,
    mimeType: "application/pdf",
    filename: "contract-draft.pdf",
    extractedText:
      "SERVICE AGREEMENT\n\nThis Service Agreement (\"Agreement\") is entered into as of January 1, 2024, between TechCorp Inc. (\"Service Provider\") and Client LLC (\"Client\").\n\n1. SERVICES\nService Provider agrees to provide software development services as outlined in Schedule A.\n\n2. PAYMENT TERMS\nClient agrees to pay $10,000 per month for services rendered.\n\n3. TERM\nThis Agreement commences on January 1, 2024 and continues for 12 months.",
    confidence: 0.99,
    correctedText:
      "SERVICE AGREEMENT\n\nThis Service Agreement (\"Agreement\") is entered into as of January 1, 2024, between TechCorp Inc. (\"Service Provider\") and Client LLC (\"Client\").\n\n1. SERVICES\nService Provider agrees to provide software development services as outlined in Schedule A.\n\n2. PAYMENT TERMS\nClient agrees to pay $10,000 per month for services rendered.\n\n3. TERM\nThis Agreement commences on January 1, 2024 and continues for 12 months.",
  },
];

export const mockBackend: backendInterface = {
  createExtractionSession: async (
    fileBlob: ExternalBlob,
    filename: string,
    mimeType: string
  ) => BigInt(sampleSessions.length + 1),

  deleteSession: async (id: bigint) => true,

  getSession: async (id: bigint) =>
    sampleSessions.find((s) => s.id === id) ?? null,

  listSessions: async (limit: bigint) =>
    sampleSessions.slice(0, Number(limit)),

  saveCorrectedText: async (id: bigint, correctedText: string) => true,

  transform: async (input) => ({
    status: BigInt(200),
    body: new Uint8Array(),
    headers: [],
  }),

  _immutableObjectStorageBlobsAreLive: async (hashes) =>
    hashes.map(() => true),

  _immutableObjectStorageBlobsToDelete: async () => [],

  _immutableObjectStorageConfirmBlobDeletion: async () => undefined,

  _immutableObjectStorageCreateCertificate: async (blobHash: string) => ({
    method: "PUT",
    blob_hash: blobHash,
  }),

  _immutableObjectStorageRefillCashier: async () => ({
    success: true,
    topped_up_amount: BigInt(0),
  }),

  _immutableObjectStorageUpdateGatewayPrincipals: async () => undefined,
};
