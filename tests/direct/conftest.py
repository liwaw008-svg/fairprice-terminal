import json
import os

# Windows workaround. The gltest direct loader maps an encoded message temp file
# onto stdin (fd 0) and then immediately unlinks it. On Windows a file with an
# open handle cannot be removed, which raises PermissionError (WinError 32) and
# aborts every contract call. Deleting the file later is harmless, so we defer
# any failed unlink to interpreter exit. This only relaxes file cleanup timing,
# it does not change contract behavior.
if os.name == "nt":
    _real_unlink = os.unlink
    _deferred = []

    def _safe_unlink(path, *args, **kwargs):
        try:
            _real_unlink(path, *args, **kwargs)
        except PermissionError:
            _deferred.append(path)

    os.unlink = _safe_unlink

    import atexit

    @atexit.register
    def _cleanup_deferred():
        for path in _deferred:
            try:
                _real_unlink(path)
            except OSError:
                pass


def mock_appraisal(direct_vm, low, mid, high, confidence=70, rationale="comparable anchored"):
    """Mock the appraiser LLM with a fixed band payload."""
    direct_vm.mock_llm(
        r".*independent goods appraiser.*",
        json.dumps(
            {
                "bandLow": low,
                "bandMid": mid,
                "bandHigh": high,
                "confidence": confidence,
                "rationale": rationale,
            }
        ),
    )
