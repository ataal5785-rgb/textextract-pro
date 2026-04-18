import List "mo:core/List";
import Runtime "mo:core/Runtime";
import Storage "mo:caffeineai-object-storage/Storage";
import OutCall "mo:caffeineai-http-outcalls/outcall";
import Types "../types/ocr";

mixin (
  sessions : List.List<Types.ExtractionSessionInternal>,
  nextSessionId : Nat,
) {
  // ── Transform callback required by the IC for HTTP outcalls ──────────────
  public query func transform(input : OutCall.TransformationInput) : async OutCall.TransformationOutput {
    Runtime.trap("not implemented");
  };

  // ── Create a new extraction session and trigger OCR processing ───────────
  // Returns the session id so the frontend can poll for results.
  public shared func createExtractionSession(
    fileBlob : Storage.ExternalBlob,
    filename : Text,
    mimeType : Text,
  ) : async Nat {
    Runtime.trap("not implemented");
  };

  // ── Retrieve a single session by id ──────────────────────────────────────
  public query func getSession(id : Nat) : async ?Types.ExtractionSession {
    Runtime.trap("not implemented");
  };

  // ── List the most recent sessions (up to limit) ───────────────────────────
  public query func listSessions(limit : Nat) : async [Types.ExtractionSession] {
    Runtime.trap("not implemented");
  };

  // ── Save manually corrected text for a session ───────────────────────────
  public shared func saveCorrectedText(id : Nat, correctedText : Text) : async Bool {
    Runtime.trap("not implemented");
  };

  // ── Delete a session ──────────────────────────────────────────────────────
  public shared func deleteSession(id : Nat) : async Bool {
    Runtime.trap("not implemented");
  };
};
