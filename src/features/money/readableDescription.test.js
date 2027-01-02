import { readableDescription } from "./readableDescription";

describe("readableDescription", () => {
  test("extracts merchant names from UPI, NEFT, and IMPS narrations while keeping raw text", () => {
    const upi = readableDescription("UPI-SWIGGY-123456789@OKAXIS-HDFC0001234-9876543210");
    expect(upi.title).toBe("Swiggy");
    expect(upi.simplified).toBe(true);
    expect(upi.raw).toBe("UPI-SWIGGY-123456789@OKAXIS-HDFC0001234-9876543210");

    const neft = readableDescription("NEFT CR-HDFC0000123-ACME TECHNOLOGIES PVT LTD-REF12345");
    expect(neft.title).toBe("Acme Technologies Pvt Ltd");
    expect(neft.simplified).toBe(true);

    const imps = readableDescription("IMPS-123456-JOHN DOE-SBIN0001234");
    expect(imps.title).toBe("John Doe");
    expect(imps.simplified).toBe(true);
  });

  test("leaves ordinary descriptions unchanged", () => {
    expect(readableDescription("Monthly Rent")).toEqual({
      title: "Monthly Rent",
      raw: "Monthly Rent",
      simplified: false,
    });
    expect(readableDescription("")).toEqual({
      title: "Untitled",
      raw: "",
      simplified: false,
    });
  });

  test("simplifies common prose transaction descriptions and preserves manual overrides", () => {
    expect(readableDescription("UPI payment to Swiggy").title).toBe("Swiggy");
    expect(readableDescription("Amazon Seller Services Pvt Ltd").title).toBe("Amazon");
    expect(readableDescription("Monthly salary credited").title).toBe("Salary");
    expect(readableDescription("Savings account interest paid").title).toBe("Interest");
    expect(readableDescription("Dividend payment received").title).toBe("Dividend");
    expect(readableDescription("Zomato online order").title).toBe("Zomato");
    expect(readableDescription("Electricity board payment").title).toBe("Electricity");
    expect(readableDescription("UPI-SWIGGY-123456@OKAXIS", "Lunch order")).toEqual({
      title: "Lunch order",
      raw: "UPI-SWIGGY-123456@OKAXIS",
      simplified: true,
      custom: true,
    });
  });
});
