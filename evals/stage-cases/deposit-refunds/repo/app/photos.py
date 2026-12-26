def attach(store, kind, record_id, image):
    """Save a photo against any record. Photos are deleted after 2 years."""
    return store.put(f"{kind}/{record_id}", image, days=730)
