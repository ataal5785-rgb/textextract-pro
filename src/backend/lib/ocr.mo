import List "mo:core/List";
import Runtime "mo:core/Runtime";
import Storage "mo:caffeineai-object-storage/Storage";
import Types "../types/ocr";
import CommonTypes "../types/common";

module {
  // Create a new extraction session (status = #pending)
  public func createSession(
    sessions : List.List<Types.ExtractionSessionInternal>,
    nextId : Nat,
    fileBlob : Storage.ExternalBlob,
    filename : Text,
    mimeType : Text,
    now : CommonTypes.Timestamp,
  ) : Types.ExtractionSessionInternal {
    Runtime.trap("not implemented");
  };

  // Update extracted text and confidence after OCR call
  public func setExtractedText(
    session : Types.ExtractionSessionInternal,
    extractedText : Text,
    confidence : Float,
    now : CommonTypes.Timestamp,
  ) {
    Runtime.trap("not implemented");
  };

  // Save manually corrected text
  public func saveCorrectedText(
    session : Types.ExtractionSessionInternal,
    correctedText : Text,
    now : CommonTypes.Timestamp,
  ) {
    Runtime.trap("not implemented");
  };

  // Mark session status
  public func setStatus(
    session : Types.ExtractionSessionInternal,
    status : Types.SessionStatus,
    now : CommonTypes.Timestamp,
  ) {
    Runtime.trap("not implemented");
  };

  // Find a session by id
  public func findById(
    sessions : List.List<Types.ExtractionSessionInternal>,
    id : Nat,
  ) : ?Types.ExtractionSessionInternal {
    Runtime.trap("not implemented");
  };

  // Remove a session from the list by id; returns true if found and removed
  public func removeById(
    sessions : List.List<Types.ExtractionSessionInternal>,
    id : Nat,
  ) : Bool {
    Runtime.trap("not implemented");
  };

  // Convert internal session to public (shared-safe) record
  public func toPublic(session : Types.ExtractionSessionInternal) : Types.ExtractionSession {
    Runtime.trap("not implemented");
  };

  // Return up to `limit` most recent sessions as public records
  public func listRecent(
    sessions : List.List<Types.ExtractionSessionInternal>,
    limit : Nat,
  ) : [Types.ExtractionSession] {
    Runtime.trap("not implemented");
  };
};
