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

interface BatchAlert {
  productName: string;
  batchNumber: string;
  expiryDate: string;
  daysUntilExpiry: number;
  qty: number;
  warehouseName: string;
  unit: string;
}

interface Props {
  tenantName: string;
  recipientName: string;
  batches: BatchAlert[];
  dashboardUrl: string;
}

type ExpirySeverity = "expired" | "urgent" | "warning" | "notice";

function getExpirySeverity(days: number): ExpirySeverity {
  if (days <= 0) return "expired";
  if (days <= 7) return "urgent";
  if (days <= 14) return "warning";
  return "notice";
}

const EXPIRY_STYLES: Record<
  ExpirySeverity,
  { bg: string; text: string; badge: string; label: string }
> = {
  expired: { bg: "#fef2f2", text: "#991b1b", badge: "#dc2626", label: "Expired" },
  urgent:  { bg: "#fef2f2", text: "#991b1b", badge: "#dc2626", label: "< 7 days" },
  warning: { bg: "#fff7ed", text: "#9a3412", badge: "#ea580c", label: "7–14 days" },
  notice:  { bg: "#fefce8", text: "#854d0e", badge: "#ca8a04", label: "14–30 days" },
};

function formatExpiryDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function ExpiryAlertEmail({
  tenantName,
  recipientName,
  batches,
  dashboardUrl,
}: Props) {
  // Sort by soonest expiry first (expired items first, then ascending by days)
  const sorted = [...batches].sort((a, b) => a.daysUntilExpiry - b.daysUntilExpiry);

  const expiredCount = sorted.filter((b) => b.daysUntilExpiry <= 0).length;
  const urgentCount  = sorted.filter((b) => b.daysUntilExpiry > 0 && b.daysUntilExpiry <= 7).length;
  const warningCount = sorted.filter((b) => b.daysUntilExpiry > 7 && b.daysUntilExpiry <= 14).length;
  const noticeCount  = sorted.filter((b) => b.daysUntilExpiry > 14).length;

  return (
    <Html lang="en" dir="ltr">
      <Head />
      <Preview>
        {sorted.length} batch{sorted.length !== 1 ? "es" : ""} expiring within 30 days —{" "}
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
          <Section
            style={{
              ...alertBannerStyle,
              backgroundColor: expiredCount > 0 ? "#fef2f2" : "#fff7ed",
              borderBottomColor: expiredCount > 0 ? "#f87171" : "#fb923c",
            }}
          >
            <Text
              style={{
                ...alertBannerText,
                color: expiredCount > 0 ? "#7f1d1d" : "#7c2d12",
              }}
            >
              🗓 Expiry Alert: {sorted.length} Batch{sorted.length !== 1 ? "es" : ""} Require
              Attention
            </Text>
          </Section>

          {/* ── Greeting + Summary ── */}
          <Section style={sectionStyle}>
            <Text style={greetingText}>Hi {recipientName},</Text>
            <Text style={bodyText}>
              The following inventory batches are expiring within the next 30 days. Please review
              and take appropriate action (quarantine, markdown, or disposal) to reduce waste and
              comply with regulations.
            </Text>

            {/* Summary badges */}
            <Row style={{ marginBottom: "8px" }}>
              {expiredCount > 0 && (
                <Column style={{ paddingRight: "8px" }}>
                  <span style={getSummaryPillStyle("#dc2626")}>
                    {expiredCount} Expired
                  </span>
                </Column>
              )}
              {urgentCount > 0 && (
                <Column style={{ paddingRight: "8px" }}>
                  <span style={getSummaryPillStyle("#dc2626")}>
                    {urgentCount} &lt; 7 days
                  </span>
                </Column>
              )}
              {warningCount > 0 && (
                <Column style={{ paddingRight: "8px" }}>
                  <span style={getSummaryPillStyle("#ea580c")}>
                    {warningCount} 7–14 days
                  </span>
                </Column>
              )}
              {noticeCount > 0 && (
                <Column>
                  <span style={getSummaryPillStyle("#ca8a04")}>
                    {noticeCount} 14–30 days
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
              <Column style={{ ...tableHeaderCell, width: "25%" }}>Product</Column>
              <Column style={{ ...tableHeaderCell, width: "16%" }}>Batch #</Column>
              <Column style={{ ...tableHeaderCell, width: "16%" }}>Expiry Date</Column>
              <Column style={{ ...tableHeaderCell, width: "11%", textAlign: "right" }}>
                Days
              </Column>
              <Column style={{ ...tableHeaderCell, width: "13%", textAlign: "right" }}>
                Qty
              </Column>
              <Column style={{ ...tableHeaderCell, width: "19%" }}>Warehouse</Column>
            </Row>

            {sorted.map((batch, idx) => {
              const severity = getExpirySeverity(batch.daysUntilExpiry);
              const styles = EXPIRY_STYLES[severity];
              const isAlternate = idx % 2 !== 0;

              return (
                <Row
                  key={idx}
                  style={{
                    backgroundColor: isAlternate
                      ? styles.bg
                      : "#ffffff",
                  }}
                >
                  <Column style={{ ...tableCell, width: "25%", fontWeight: "500" }}>
                    {batch.productName}
                  </Column>
                  <Column style={{ ...tableCell, width: "16%", color: "#4b5563", fontFamily: "monospace" }}>
                    {batch.batchNumber}
                  </Column>
                  <Column style={{ ...tableCell, width: "16%", color: "#4b5563" }}>
                    {formatExpiryDate(batch.expiryDate)}
                  </Column>
                  <Column
                    style={{
                      ...tableCell,
                      width: "11%",
                      textAlign: "right",
                      fontWeight: "700",
                      color: styles.badge,
                    }}
                  >
                    {batch.daysUntilExpiry <= 0
                      ? "Expired"
                      : `${batch.daysUntilExpiry}d`}
                  </Column>
                  <Column style={{ ...tableCell, width: "13%", textAlign: "right" }}>
                    {batch.qty.toLocaleString()} {batch.unit}
                  </Column>
                  <Column style={{ ...tableCell, width: "19%", color: "#4b5563" }}>
                    {batch.warehouseName}
                  </Column>
                </Row>
              );
            })}
          </Section>

          <Hr style={hrStyle} />

          {/* ── Legend ── */}
          <Section style={{ padding: "12px 32px" }}>
            <Row>
              <Column>
                <Text style={legendTitle}>Severity Guide:</Text>
              </Column>
            </Row>
            <Row>
              <Column style={{ paddingRight: "16px" }}>
                <span style={getLegendDot("#dc2626")} /> <span style={legendText}>Red — Expired or &lt; 7 days</span>
              </Column>
              <Column style={{ paddingRight: "16px" }}>
                <span style={getLegendDot("#ea580c")} /> <span style={legendText}>Orange — 7–14 days</span>
              </Column>
              <Column>
                <span style={getLegendDot("#ca8a04")} /> <span style={legendText}>Yellow — 14–30 days</span>
              </Column>
            </Row>
          </Section>

          <Hr style={hrStyle} />

          {/* ── CTA ── */}
          <Section style={{ ...sectionStyle, textAlign: "center" }}>
            <Text style={ctaHelperText}>
              Manage expiring batches from your inventory dashboard.
            </Text>
            <Button style={buttonStyle} href={dashboardUrl}>
              Open Dashboard
            </Button>
          </Section>

          <Hr style={hrStyle} />

          {/* ── Footer ── */}
          <Section style={footerStyle}>
            <Text style={footerText}>
              This is an automated daily expiry check sent by {tenantName} IMS.
            </Text>
            <Text style={footerText}>
              To adjust alert thresholds, visit your notification settings.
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

function getLegendDot(color: string): React.CSSProperties {
  return {
    backgroundColor: color,
    borderRadius: "50%",
    display: "inline-block",
    height: "10px",
    marginRight: "4px",
    verticalAlign: "middle",
    width: "10px",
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
  maxWidth: "700px",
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
  borderBottom: "2px solid",
  padding: "10px 32px",
  textAlign: "center",
};

const alertBannerText: React.CSSProperties = {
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

const legendTitle: React.CSSProperties = {
  color: "#374151",
  fontSize: "12px",
  fontWeight: "600",
  margin: "0 0 6px",
};

const legendText: React.CSSProperties = {
  color: "#4b5563",
  fontSize: "12px",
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

export default ExpiryAlertEmail;
