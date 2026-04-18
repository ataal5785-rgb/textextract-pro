import Storage "mo:caffeineai-object-storage/Storage";

module {
  // Extraction session status
  public type SessionStatus = {
    #pending;
    #processing;
    #complete;
    #failed;
  };

  // Public (shared-safe) session record returned to callers
  public type ExtractionSession = {
    id : Nat;
    fileBlob : Storage.ExternalBlob;
    filename : Text;
    mimeType : Text;
    extractedText : Text;
    correctedText : Text;
    confidence : Float;
    status : SessionStatus;
    createdAt : Int;
    updatedAt : Int;
  };

  // Mutable internal session stored in canister state
  public type ExtractionSessionInternal = {
    id : Nat;
    fileBlob : Storage.ExternalBlob;
    var filename : Text;
    var mimeType : Text;
    var extractedText : Text;
    var correctedText : Text;
    var confidence : Float;
    var status : SessionStatus;
    createdAt : Int;
    var updatedAt : Int;
  };
};
