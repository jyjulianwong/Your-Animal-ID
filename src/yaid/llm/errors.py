class ModelUnavailableError(RuntimeError):
    """The model could not be reached, timed out, or returned something unusable."""


class PortraitRefusedError(RuntimeError):
    """The image model declined to draw this photo (its own safety rules, not ours)."""
