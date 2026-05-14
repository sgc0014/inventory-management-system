import {
  Body,
  Button,
  Column,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Img,
  Preview,
  Row,
  Section,
  Text,
} from "@react-email/components";
import * as React from "react";

interface LineItem {
  productName: string;
  sku: string;
  qty: number;
  unitCost: number;
  subtotal: number;
}

interface Props {
  poNumber: string;
  tenantName: string;
  tenantLogo?: string;
  supplierName: string;
  items: LineItem[];
  subtotal: number;
  taxAmount: number;
  shippingCost: number;
  total: number;
  expectedDate?: string;
  notes?: string;
  poUrl: string;
  currency: string;
}

function formatCurrency(amount: number, currency: string): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function PurchaseOrderEmail({
  poNumber,
  tenantName,
  tenantLogo,
  supplierName,
  items,
  subtotal,
  taxAmount,
  shippingCost,
  total,
  expectedDate,
  notes,
  poUrl,
  currency,
}: Props) {
  return (
    <Html lang="en" dir="ltr">
      <Head />
      <Preview>
        Purchase Order #{poNumber} from {tenantName}
      </Preview>
      <Body style={bodyStyle}>
        <Container style={containerStyle}>
          {/* ── Header ── */}
          <Section style={headerStyle}>
            {tenantLogo ? (
              <Img
                src={tenantLogo}
                alt={tenantName}
                width={120}
                height={40}
                style={{ objectFit: "contain", marginBottom: "8px" }}
              />
            ) : null}
            <Heading style={tenantNameStyle}>{tenantName}</Heading>
          </Section>

          <Hr style={hrStyle} />

          {/* ── Title ── */}
          <Section style={sectionStyle}>
            <Heading as="h2" style={h2Style}>
              Purchase Order #{poNumber}
            </Heading>
            <Text style={mutedText}>
              <strong>Supplier:</strong> {supplierName}
            </Text>
            {expectedDate ? (
              <Text style={mutedText}>
                <strong>Expected Delivery:</strong>{" "}
                {new Date(expectedDate).toLocaleDateString("en-US", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </Text>
            ) : null}
          </Section>

          <Hr style={hrStyle} />

          {/* ── Line Items Table Header ── */}
          <Section style={sectionStyle}>
            <Heading as="h3" style={h3Style}>
              Order Items
            </Heading>

            {/* Table header row */}
            <Row style={tableHeaderRow}>
              <Column style={{ ...tableHeaderCell, width: "35%" }}>Product</Column>
              <Column style={{ ...tableHeaderCell, width: "20%" }}>SKU</Column>
              <Column style={{ ...tableHeaderCell, width: "15%", textAlign: "right" }}>
                Qty
              </Column>
              <Column style={{ ...tableHeaderCell, width: "15%", textAlign: "right" }}>
                Unit Cost
              </Column>
              <Column style={{ ...tableHeaderCell, width: "15%", textAlign: "right" }}>
                Subtotal
              </Column>
            </Row>

            {/* Line items */}
            {items.map((item, idx) => (
              <Row key={idx} style={idx % 2 === 0 ? tableRowEven : tableRowOdd}>
                <Column style={{ ...tableCell, width: "35%" }}>
                  {item.productName}
                </Column>
                <Column style={{ ...tableCell, width: "20%", color: "#6b7280" }}>
                  {item.sku}
                </Column>
                <Column style={{ ...tableCell, width: "15%", textAlign: "right" }}>
                  {item.qty.toLocaleString()}
                </Column>
                <Column style={{ ...tableCell, width: "15%", textAlign: "right" }}>
                  {formatCurrency(item.unitCost, currency)}
                </Column>
                <Column
                  style={{ ...tableCell, width: "15%", textAlign: "right", fontWeight: "600" }}
                >
                  {formatCurrency(item.subtotal, currency)}
                </Column>
              </Row>
            ))}
          </Section>

          <Hr style={hrStyle} />

          {/* ── Totals ── */}
          <Section style={sectionStyle}>
            <Row style={totalsRow}>
              <Column style={{ width: "65%" }} />
              <Column style={{ width: "35%" }}>
                <Row style={totalsLineRow}>
                  <Column style={totalsLabelCell}>Subtotal</Column>
                  <Column style={totalsValueCell}>
                    {formatCurrency(subtotal, currency)}
                  </Column>
                </Row>
                <Row style={totalsLineRow}>
                  <Column style={totalsLabelCell}>Tax</Column>
                  <Column style={totalsValueCell}>
                    {formatCurrency(taxAmount, currency)}
                  </Column>
                </Row>
                <Row style={totalsLineRow}>
                  <Column style={totalsLabelCell}>Shipping</Column>
                  <Column style={totalsValueCell}>
                    {formatCurrency(shippingCost, currency)}
                  </Column>
                </Row>
                <Hr style={{ ...hrStyle, margin: "8px 0" }} />
                <Row style={totalsLineRow}>
                  <Column style={{ ...totalsLabelCell, fontWeight: "700", fontSize: "16px" }}>
                    Total
                  </Column>
                  <Column
                    style={{
                      ...totalsValueCell,
                      fontWeight: "700",
                      fontSize: "16px",
                      color: "#111827",
                    }}
                  >
                    {formatCurrency(total, currency)}
                  </Column>
                </Row>
              </Column>
            </Row>
          </Section>

          {/* ── Notes ── */}
          {notes ? (
            <>
              <Hr style={hrStyle} />
              <Section style={sectionStyle}>
                <Heading as="h3" style={h3Style}>
                  Notes
                </Heading>
                <Text style={noteText}>{notes}</Text>
              </Section>
            </>
          ) : null}

          <Hr style={hrStyle} />

          {/* ── CTA ── */}
          <Section style={{ ...sectionStyle, textAlign: "center" }}>
            <Button style={buttonStyle} href={poUrl}>
              View Purchase Order
            </Button>
          </Section>

          <Hr style={hrStyle} />

          {/* ── Footer ── */}
          <Section style={footerStyle}>
            <Text style={footerText}>
              This email was sent by {tenantName} using IMS — Inventory Management System.
            </Text>
            <Text style={footerText}>
              If you received this email in error, please disregard it.
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const bodyStyle: React.CSSProperties = {
  backgroundColor: "#f3f4f6",
  fontFamily:
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  margin: 0,
  padding: "32px 0",
};

const containerStyle: React.CSSProperties = {
  backgroundColor: "#ffffff",
  borderRadius: "8px",
  margin: "0 auto",
  maxWidth: "640px",
  overflow: "hidden",
  border: "1px solid #e5e7eb",
};

const headerStyle: React.CSSProperties = {
  backgroundColor: "#1e293b",
  padding: "24px 32px",
  textAlign: "center",
};

const tenantNameStyle: React.CSSProperties = {
  color: "#ffffff",
  fontSize: "22px",
  fontWeight: "700",
  margin: "0",
};

const sectionStyle: React.CSSProperties = {
  padding: "24px 32px",
};

const h2Style: React.CSSProperties = {
  color: "#111827",
  fontSize: "20px",
  fontWeight: "700",
  margin: "0 0 12px",
};

const h3Style: React.CSSProperties = {
  color: "#374151",
  fontSize: "14px",
  fontWeight: "600",
  letterSpacing: "0.05em",
  margin: "0 0 12px",
  textTransform: "uppercase",
};

const mutedText: React.CSSProperties = {
  color: "#4b5563",
  fontSize: "14px",
  lineHeight: "20px",
  margin: "4px 0",
};

const hrStyle: React.CSSProperties = {
  borderColor: "#e5e7eb",
  borderTopWidth: "1px",
  margin: "0",
};

const tableHeaderRow: React.CSSProperties = {
  backgroundColor: "#f9fafb",
};

const tableHeaderCell: React.CSSProperties = {
  borderBottom: "2px solid #e5e7eb",
  color: "#374151",
  fontSize: "12px",
  fontWeight: "600",
  letterSpacing: "0.05em",
  padding: "8px 6px",
  textTransform: "uppercase",
};

const tableRowEven: React.CSSProperties = {
  backgroundColor: "#ffffff",
};

const tableRowOdd: React.CSSProperties = {
  backgroundColor: "#f9fafb",
};

const tableCell: React.CSSProperties = {
  borderBottom: "1px solid #f3f4f6",
  color: "#111827",
  fontSize: "14px",
  padding: "10px 6px",
  verticalAlign: "top",
};

const totalsRow: React.CSSProperties = {};

const totalsLineRow: React.CSSProperties = {
  marginBottom: "4px",
};

const totalsLabelCell: React.CSSProperties = {
  color: "#6b7280",
  fontSize: "14px",
  padding: "3px 0",
};

const totalsValueCell: React.CSSProperties = {
  color: "#374151",
  fontSize: "14px",
  padding: "3px 0",
  textAlign: "right",
};

const noteText: React.CSSProperties = {
  backgroundColor: "#f9fafb",
  border: "1px solid #e5e7eb",
  borderRadius: "6px",
  color: "#4b5563",
  fontSize: "14px",
  lineHeight: "20px",
  margin: "0",
  padding: "12px 16px",
  whiteSpace: "pre-wrap",
};

const buttonStyle: React.CSSProperties = {
  backgroundColor: "#2563eb",
  borderRadius: "6px",
  color: "#ffffff",
  display: "inline-block",
  fontSize: "15px",
  fontWeight: "600",
  padding: "12px 32px",
  textDecoration: "none",
};

const footerStyle: React.CSSProperties = {
  backgroundColor: "#f9fafb",
  padding: "20px 32px",
  textAlign: "center",
};

const footerText: React.CSSProperties = {
  color: "#9ca3af",
  fontSize: "12px",
  lineHeight: "18px",
  margin: "2px 0",
};

export default PurchaseOrderEmail;
