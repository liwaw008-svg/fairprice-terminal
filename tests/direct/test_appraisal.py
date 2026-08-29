"""Direct mode tests for appraisal backstops and paged views.

Direct mode runs the leader function only. These tests exercise the defensive
parse and deterministic backstops that guard storage after the leader returns.
"""

from conftest import mock_appraisal

CONTRACT = "contracts/contract.py"


def _list_one(contract, direct_vm, sender):
    direct_vm.sender = sender
    return contract.list_good(
        "Studio monitor speaker",
        "electronics",
        "good",
        300,
        "A single powered studio monitor speaker in good working order.",
    )


def test_appraisal_stores_clamped_band(direct_vm, direct_deploy, direct_alice):
    contract = direct_deploy(CONTRACT)
    listing_id = _list_one(contract, direct_vm, direct_alice)

    mock_appraisal(direct_vm, 200, 300, 420, confidence=82)
    contract.request_appraisal(listing_id)

    listing = contract.get_listing(listing_id)
    assert listing["appraiseState"] == "appraised"
    assert listing["bandLow"] == "200"
    assert listing["bandMid"] == "300"
    assert listing["bandHigh"] == "420"
    assert listing["confidence"] == "82"
    assert listing["revision"] == "1"

    summary = contract.get_summary()
    assert summary["totalAppraised"] == "1"


def test_non_monotonic_band_rejected(direct_vm, direct_deploy, direct_alice):
    contract = direct_deploy(CONTRACT)
    listing_id = _list_one(contract, direct_vm, direct_alice)

    # low > high violates ordering, backstop must reject.
    mock_appraisal(direct_vm, 500, 300, 200)
    contract.request_appraisal(listing_id)

    listing = contract.get_listing(listing_id)
    assert listing["appraiseState"] == "rejected"
    summary = contract.get_summary()
    assert summary["totalRejected"] == "1"
    assert summary["totalAppraised"] == "0"


def test_band_too_wide_rejected(direct_vm, direct_deploy, direct_alice):
    contract = direct_deploy(CONTRACT)
    listing_id = _list_one(contract, direct_vm, direct_alice)

    # Width 900 on midpoint 500 is 180 percent, over the 80 percent cap.
    mock_appraisal(direct_vm, 50, 500, 950)
    contract.request_appraisal(listing_id)

    listing = contract.get_listing(listing_id)
    assert listing["appraiseState"] == "rejected"
    assert "wide" in listing["rationale"].lower()


def test_confidence_clamped(direct_vm, direct_deploy, direct_alice):
    contract = direct_deploy(CONTRACT)
    listing_id = _list_one(contract, direct_vm, direct_alice)

    mock_appraisal(direct_vm, 250, 300, 360, confidence=250)
    contract.request_appraisal(listing_id)

    listing = contract.get_listing(listing_id)
    assert listing["confidence"] == "100"


def test_reappraisal_updates_revision(direct_vm, direct_deploy, direct_alice):
    contract = direct_deploy(CONTRACT)
    listing_id = _list_one(contract, direct_vm, direct_alice)

    mock_appraisal(direct_vm, 250, 300, 360)
    contract.request_appraisal(listing_id)

    direct_vm.clear_mocks()
    mock_appraisal(direct_vm, 260, 320, 380)
    contract.request_appraisal(listing_id)

    listing = contract.get_listing(listing_id)
    assert listing["revision"] == "2"
    assert listing["bandMid"] == "320"
    summary = contract.get_summary()
    # Still one appraised listing, not double counted.
    assert summary["totalAppraised"] == "1"


def test_paged_view_newest_first(direct_vm, direct_deploy, direct_alice):
    contract = direct_deploy(CONTRACT)
    direct_vm.sender = direct_alice
    first = contract.list_good(
        "Item one", "tool", "fair", 10, "The first listed tool for paging tests."
    )
    second = contract.list_good(
        "Item two", "tool", "good", 20, "The second listed tool for paging tests."
    )

    page = contract.get_page(0, 20)
    assert page["total"] == 2
    assert page["items"][0]["listingId"] == second
    assert page["items"][1]["listingId"] == first
    assert page["hasMore"] is False


def test_comparables_only_appraised(direct_vm, direct_deploy, direct_alice):
    contract = direct_deploy(CONTRACT)
    direct_vm.sender = direct_alice
    anchor = contract.list_good(
        "Anchor speaker",
        "electronics",
        "good",
        300,
        "An anchor listing that will be appraised and used as a comparable.",
    )
    mock_appraisal(direct_vm, 280, 320, 360)
    contract.request_appraisal(anchor)

    target = contract.list_good(
        "Target speaker",
        "electronics",
        "good",
        310,
        "A target listing that should see the anchor as its comparable.",
    )
    comps = contract.get_comparables(target)
    assert len(comps["comparables"]) == 1
    assert comps["comparables"][0]["bandMid"] == 320
