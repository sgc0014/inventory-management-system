import {
  Body,
  Button,
  Column,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Row,
  Section,
  Text,
} from "@react-email/components";
import * as React from "react";

interface StockAlert {
  productName: string;
  sku: string;
  warehouseName: string;
  currentQty: number;
  reorderPoint: number;
  reorderQty: number;
  unit: string;
}

interface Props {
  tenantName: string;
  recipientName: string;
  alerts: StockAlert[];
  dashboardUrl: string;
}

type Severity = "out" | "critical" | "low";

function getSeverity(currentQty: number, reorderPoint: number): Severity {
  if (currentQty <= 0) return "out";
  if (currentQty <= reorderPoint * 0.5) return "critical";
  return "low";
}

const SEVERITY_COLORS: Record<Severity, { bg: string; text: string; label: string; badge: string }> = {
  out: { bg: "#fef2f2", text: "#991b1b", label: "Out of Stock", badge: "#dc2626" },
  critical: { bg: "#fff7ed", text: "#9a3412", label: "Critical", badge: "#ea580c" },
  low: { bg: "#fefce8", text: "#854d0e", label: "Low Stock", badge: "#ca8a04" },
};

export function LowStockAlertEmail({
  tenantName,
  recipientName,
  alerts,
  dashboardUrl,
}: Props) {
  const outOfStock = alerts.filter((a) => getSeverity(a.currentQty, a.reorderPoint) === "out");
  const critical = alerts.filter((a) => getSeverity(a.currentQty, a.reorderPoint) === "critical");
  const low = alerts.filter((a) => getSeverity(a.currentQty, a.reorderPoint) === "low");

  const sortedAlerts = [...outOfStock, ...critical, ...low];

  return (
    <Html lang="en" dir="ltr">
      <Head />
      <Preview>
        {alerts.length} low stock alert{alerts.length !== 1 ? "s" : ""} require your attention —{" "}
        {tenantName}
      </Preview>
      <Body style={bodyStyle}>
        <Container style={containerStyle}>
          {/* ── Header ── */}
          <Section style={headerStyle}>
            <Heading style={headerHeadingStyle}>{tenantName}</Heading>
            <Text style={headerSubtitleStyle}>Inventory Management System</Text>
          </Section>

          {/* ── Alert Banner ── */}
          <Section style={alertBannerStyle}>
            <Text style={alertBannerText}>
              ⚠️ {alerts.length} Low Stock Alert{alerts.length !== 1 ? "s" : ""}
            </Text>
          </Section>

          {/* ── Greeting ── */}
          <Section style={sectionStyle}>
            <Text style={greetingText}>Hi {recipientName},</Text>
            <Text style={bodyText}>
              The following products are at or below their reorder point. Please review and place
              purchase orders as needed to avoid stockouts.
            </Text>

            {/* ── Summary pills ── */}
            <Row style={{ marginBottom: "16px" }}>
              {outOfStock.length > 0 && (
                <Column style={{ paddingRight: "8px" }}>
                  <span style={getSummaryPillStyle("#dc2626")}>
                    {outOfStock.length} Out of Stock
                  </span>
                </Column>
              )}
              {critical.length > 0 && (
                <Column style={{ paddingRight: "8px" }}>
                  <span style={getSummaryPillStyle("#ea580c")}>
                    {critical.length} Critical
                  </span>
                </Column>
              )}
              {low.length > 0 && (
                <Column>
                  <span style={getSummaryPillStyle("#ca8a04")}>
                    {low.length} Low
                  </span>
                </Column>
              )}
            </Row>
          </Section>

          <Hr style={hrStyle} />

          {/* ── Table ── */}
          <Section style={sectionStyle}>
            {/* Table Header */}
            <Row style={tableHeaderRow}>
              <Column style={{ ...tableHeaderCell, width: "28%" }}>Product</Column>
              <Column style={{ ...tableHeaderCell, width: "16%" }}>SKU</Column>
              <Column style={{ ...tableHeaderCell, width: "20%" }}>Warehouse</Column>
              <Column style={{ ...tableHeaderCell, width: "12%", textAlign: "right" }}>
                Current
              </Column>
              <Column style={{ ...tableHeaderCell, width: "12%", textAlign: "right" }}>
                Reorder At
              </Column>
              <Column style={{ ...tableHeaderCell, width: "12%", textAlign: "center" }}>
                Status
              </Column>
            </Row>

            {sortedAlerts.map((alert, idx) => {
              const severity = getSeverity(alert.currentQty, alert.reorderPoint);
              const colors = SEVERITY_COLORS[severity];
              return (
                <Row
                  key={idx}
                  style={{
                    backgroundColor: idx % 2 === 0 ? "#ffffff" : "#f9fafb",
                  }}
                >
                  <Column style={{ ...tableCell, width: "28%", fontWeight: "500" }}>
                    {alert.productName}
                  </Column>
                  <Column style={{ ...tableCell, width: "16%", color: "#6b7280" }}>
                    {alert.sku}
                  </Column>
                  <Column style={{ ...tableCell, width: "20%", color: "#4b5563" }}>
                    {alert.warehouseName}
                  </Column>
                  <Column
                    style={{
                      ...tableCell,
                      width: "12%",
                      textAlign: "right",
                      fontWeight: "700",
                      color: colors.badge,
                    }}
                  >
                    {alert.currentQty.toLocaleString()} {alert.unit}
                  </Column>
                  <Column style={{ ...tableCell, width: "12%", textAlign: "right", color: "#6b7280" }}>
                    {alert.reorderPoint.toLocaleString()} {alert.unit}
                  </Column>
                  <Column style={{ ...tableCell, width: "12%", textAlign: "center" }}>
                    <span
                      style={{
                        backgroundColor: colors.bg,
                        borderRadius: "9999px",
                        color: colors.text,
                        display: "inline-block",
                        fontSize: "11px",
                        fontWeight: "600",
                        padding: "2px 8px",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {colors.label}
                    </span>
                  </Column>
                </Row>
              );
            })}
          </Section>

          <Hr style={hrStyle} />

          {/* ── CTA ── */}
          <Section style={{ ...sectionStyle, textAlign: "center" }}>
            <Text style={ctaHelperText}>
              Click below to manage purchase orders and reorder stock.
            </Text>
            <Button style={buttonStyle} href={dashboardUrl}>
              Go to Dashboard
            </Button>
          </Section>

          <Hr style={hrStyle} />

          {/* ── Footer ── */}
          <Section style={footerStyle}>
            <Text style={footerText}>
              You are receiving this alert because you are a manager or owner in {tenantName}.
            </Text>
            <Text style={footerText}>
              To update your notification preferences, visit your account settings.
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

function getSummaryPillStyle(color: string): React.CSSProperties {
  return {
    backgroundColor: color,
    borderRadius: "9999px",
    color: "#ffffff",
    display: "inline-block",
    fontSize: "12px",
    fontWeight: "600",
    padding: "3px 10px",
    whiteSpace: "nowrap",
  };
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
  maxWidth: "680px",
  overflow: "hidden",
  border: "1px solid #e5e7eb",
};

const headerStyle: React.CSSProperties = {
  backgroundColor: "#1e293b",
  padding: "20px 32px",
  textAlign: "center",
};

const headerHeadingStyle: React.CSSProperties = {
  color: "#ffffff",
  fontSize: "20px",
  fontWeight: "700",
  margin: "0 0 4px",
};

const headerSubtitleStyle: React.CSSProperties = {
  color: "#94a3b8",
  fontSize: "12px",
  margin: "0",
};

const alertBannerStyle: React.CSSProperties = {
  backgroundColor: "#fef3c7",
  borderBottom: "2px solid #f59e0b",
  padding: "10px 32px",
  textAlign: "center",
};

const alertBannerText: React.CSSProperties = {
  color: "#92400e",
  fontSize: "14px",
  fontWeight: "600",
  margin: "0",
};

const sectionStyle: React.CSSProperties = {
  padding: "20px 32px",
};

const greetingText: React.CSSProperties = {
  color: "#111827",
  fontSize: "16px",
  fontWeight: "600",
  margin: "0 0 8px",
};

const bodyText: React.CSSProperties = {
  color: "#4b5563",
  fontSize: "14px",
  lineHeight: "22px",
  margin: "0 0 16px",
};

const hrStyle: React.CSSProperties = {
  borderColor: "#e5e7eb",
  borderTopWidth: "1px",
  margin: "0",
};

const tableHeaderRow: React.CSSProperties = {
  backgroundColor: "#f1f5f9",
};

const tableHeaderCell: React.CSSProperties = {
  borderBottom: "2px solid #cbd5e1",
  color: "#374151",
  fontSize: "11px",
  fontWeight: "700",
  letterSpacing: "0.06em",
  padding: "8px 6px",
  textTransform: "uppercase",
};

const tableCell: React.CSSProperties = {
  borderBottom: "1px solid #f3f4f6",
  color: "#111827",
  fontSize: "13px",
  padding: "10px 6px",
  verticalAlign: "middle",
};

const ctaHelperText: React.CSSProperties = {
  color: "#6b7280",
  fontSize: "13px",
  margin: "0 0 16px",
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
  padding: "16px 32px",
  textAlign: "center",
};

const footerText: React.CSSProperties = {
  color: "#9ca3af",
  fontSize: "12px",
  lineHeight: "18px",
  margin: "2px 0",
};

export default LowStockAlertEmail;
