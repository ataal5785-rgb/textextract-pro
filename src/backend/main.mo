import List "mo:core/List";
import MixinObjectStorage "mo:caffeineai-object-storage/Mixin";
import OcrMixin "mixins/ocr-api";
import OcrTypes "types/ocr";

actor {
  // ── Extraction session state ──────────────────────────────────────────────
  let sessions = List.empty<OcrTypes.ExtractionSessionInternal>();
  var nextSessionId : Nat = 0;

  // ── Object-storage infrastructure ────────────────────────────────────────
  include MixinObjectStorage();

  // ── OCR / extraction API ──────────────────────────────────────────────────
  include OcrMixin(sessions, nextSessionId);
};
