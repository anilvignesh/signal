REFUND_WINDOW_DAYS = 180  # the provider refuses refunds on older charges


def charge(provider, card, cents, key):
    return provider.charge(card, cents, idempotency_key=key)


def refund(provider, charge_id, cents):
    """Refund a charge. Tries 3 times on a timeout."""
    for attempt in range(3):
        try:
            return provider.refund(charge_id, cents)
        except TimeoutError:
            if attempt == 2:
                raise
