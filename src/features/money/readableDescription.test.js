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
});
