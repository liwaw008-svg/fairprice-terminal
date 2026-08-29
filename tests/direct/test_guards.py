"""Direct mode tests for deterministic input and state guards."""

CONTRACT = "contracts/contract.py"


def test_list_good_happy_path(direct_vm, direct_deploy, direct_alice):
    contract = direct_deploy(CONTRACT)
    direct_vm.sender = direct_alice

    listing_id = contract.list_good(
        "Vintage synth keyboard",
        "instrument",
        "good",
        800,
        "A working analog synthesizer with minor cosmetic wear on the case.",
    )
    assert listing_id == "LST-000001"

    listing = contract.get_listing(listing_id)
    assert listing["appraiseState"] == "unpriced"
    assert listing["category"] == "instrument"
    assert listing["condition"] == "good"
    assert listing["askUnitPrice"] == "800"


def test_reject_unknown_category(direct_vm, direct_deploy, direct_alice):
    contract = direct_deploy(CONTRACT)
    direct_vm.sender = direct_alice
    with direct_vm.expect_revert("Unknown category"):
        contract.list_good(
            "Mystery object",
            "spaceship",
            "good",
            100,
            "Something that does not fit any category at all.",
        )


def test_reject_unknown_condition(direct_vm, direct_deploy, direct_alice):
    contract = direct_deploy(CONTRACT)
    direct_vm.sender = direct_alice
    with direct_vm.expect_revert("Unknown condition"):
        contract.list_good(
            "Old chair",
            "furniture",
            "pristine",
            50,
            "A chair with an invalid condition grade for testing.",
        )


def test_reject_price_out_of_bounds(direct_vm, direct_deploy, direct_alice):
    contract = direct_deploy(CONTRACT)
    direct_vm.sender = direct_alice
    with direct_vm.expect_revert("Ask price out of bounds"):
        contract.list_good(
            "Priceless artifact",
            "collectible",
            "mint",
            999_999_999,
            "A collectible priced far beyond the allowed maximum bound.",
        )


def test_reject_short_title(direct_vm, direct_deploy, direct_alice):
    contract = direct_deploy(CONTRACT)
    direct_vm.sender = direct_alice
    with direct_vm.expect_revert("Title too short"):
        contract.list_good(
            "x",
            "tool",
            "fair",
            20,
            "A tool with a title that is far too short to be accepted.",
        )


def test_reject_short_description(direct_vm, direct_deploy, direct_alice):
    contract = direct_deploy(CONTRACT)
    direct_vm.sender = direct_alice
    with direct_vm.expect_revert("Description too short"):
        contract.list_good("Hammer", "tool", "good", 20, "short")


def test_appraisal_requires_seller(direct_vm, direct_deploy, direct_alice, direct_bob):
    contract = direct_deploy(CONTRACT)
    direct_vm.sender = direct_alice
    listing_id = contract.list_good(
        "Road bike",
        "vehicle",
        "excellent",
        1200,
        "A lightweight road bike, recently serviced with new tires.",
    )
    direct_vm.sender = direct_bob
    with direct_vm.expect_revert("Only seller may appraise"):
        contract.request_appraisal(listing_id)


def test_appraisal_missing_listing(direct_vm, direct_deploy, direct_alice):
    contract = direct_deploy(CONTRACT)
    direct_vm.sender = direct_alice
    with direct_vm.expect_revert("No such listing"):
        contract.request_appraisal("LST-999999")
