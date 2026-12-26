from datetime import datetime
from app.settings import QUIET_HOURS


def send_text(phone, body, provider, now=None):
    """Send one text. Returns the provider id, or None when nothing was sent."""
    hour = (now or datetime.now()).hour
    start, end = QUIET_HOURS
    if hour >= start or hour < end:
        return None
    return provider.send(phone, body)
