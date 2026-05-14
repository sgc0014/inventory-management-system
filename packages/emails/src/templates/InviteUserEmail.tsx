import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Section,
  Text,
} from "@react-email/components";
import * as React from "react";

type UserRole = "OWNER" | "MANAGER" | "STAFF" | "VIEWER";

interface Props {
  tenantName: string;
  inviterName: string;
  recipientEmail: string;
  role: UserRole;
  inviteUrl: string;
}

const ROLE_META: Record<
  UserRole,
  { label: string; description: string; color: string }
> = {
  OWNER: {
    label: "Owner",
    description:
      "Full access to all features including billing, settings, team management, and all inventory operations.",
    color: "#7c3aed",
  },
  MANAGER: {
    label: "Manager",
    description:
      "Can manage products, purchase orders, transfers, suppliers, and run reports. Cannot access billing or system settings.",
    color: "#2563eb",
  },
  STAFF: {
    label: "Staff",
    description:
      "Can receive stock, process transfers, perform stocktakes, and view inventory levels. Cannot create POs or manage settings.",
    color: "#059669",
  },
  VIEWER: {
    label: "Viewer",
    description:
      "Read-only access to inventory data and reports. Cannot make any changes.",
    color: "#6b7280",
  },
};

export function InviteUserEmail({
  tenantName,
  inviterName,
  recipientEmail,
  role,
  inviteUrl,
}: Props) {
  const roleMeta = ROLE_META[role];

  return (
    <Html lang="en" dir="ltr">
      <Head />
      <Preview>
        {inviterName} has invited you to join {tenantName} on IMS
      </Preview>
      <Body style={bodyStyle}>
        <Container style={containerStyle}>
          {/* ── Header ── */}
          <Section style={headerStyle}>
            <Heading style={headerHeadingStyle}>{tenantName}</Heading>
            <Text style={headerSubtitleStyle}>Inventory Management System</Text>
          </Section>

          {/* ── Body ── */}
          <Section style={sectionStyle}>
            <Heading as="h2" style={h2Style}>
              You've been invited!
            </Heading>

            <Text style={bodyText}>
              <strong>{inviterName}</strong> has invited you to join{" "}
              <strong>{tenantName}</strong> on IMS — a multi-warehouse inventory
              management platform.
            </Text>

            <Text style={bodyText}>
              Your account will be created using:{" "}
              <strong style={{ color: "#2563eb" }}>{recipientEmail}</strong>
            </Text>

            {/* Role card */}
            <Section
              style={{
                ...roleCardStyle,
                borderLeftColor: roleMeta.color,
              }}
            >
              <Text style={roleTitleStyle}>
                Your role:{" "}
                <span
                  style={{
                    backgroundColor: roleMeta.color,
                    borderRadius: "4px",
                    color: "#ffffff",
                    fontSize: "12px",
                    fontWeight: "600",
                    padding: "2px 8px",
                  }}
                >
                  {roleMeta.label}
                </span>
              </Text>
              <Text style={roleDescriptionStyle}>{roleMeta.description}</Text>
            </Section>

            {/* CTA */}
            <Section style={{ textAlign: "center", padding: "24px 0 8px" }}>
              <Button style={buttonStyle} href={inviteUrl}>
                Accept Invitation
              </Button>
            </Section>

            <Text style={expiryNote}>
              This invitation link expires in 72 hours. If you did not expect
              this invitation, you can safely ignore this email.
            </Text>
          </Section>

          <Hr style={hrStyle} />

          {/* ── What is IMS ── */}
          <Section style={featureSectionStyle}>
            <Heading as="h3" style={h3Style}>
              What you can do with IMS
            </Heading>
            <Text style={featureItem}>
              📦 Track inventory across multiple warehouses in real-time
            </Text>
            <Text style={featureItem}>
              🛒 Manage purchase orders and supplier relationships
            </Text>
            <Text style={featureItem}>
              🔄 Process stock transfers between locations
            </Text>
            <Text style={featureItem}>
              📊 Generate reports and monitor stock health
            </Text>
            <Text style={featureItem}>
              ⚠️ Receive low-stock and expiry alerts automatically
            </Text>
          </Section>

          <Hr style={hrStyle} />

          {/* ── Footer ── */}
          <Section style={footerStyle}>
            <Text style={footerText}>
              Invited by {inviterName} at {tenantName}.
            </Text>
            <Text style={footerText}>
              If you did not expect this invitation, please disregard this email.
              Your information will not be shared without your consent.
            </Text>
            <Text style={{ ...footerText, marginTop: "8px" }}>
              Having trouble with the button?{" "}
              <a href={inviteUrl} style={{ color: "#2563eb" }}>
                Copy this link
              </a>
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
  maxWidth: "560px",
  overflow: "hidden",
  border: "1px solid #e5e7eb",
};

const headerStyle: React.CSSProperties = {
  backgroundColor: "#1e293b",
  padding: "24px 32px",
  textAlign: "center",
};

const headerHeadingStyle: React.CSSProperties = {
  color: "#ffffff",
  fontSize: "22px",
  fontWeight: "700",
  margin: "0 0 4px",
};

const headerSubtitleStyle: React.CSSProperties = {
  color: "#94a3b8",
  fontSize: "12px",
  margin: "0",
};

const sectionStyle: React.CSSProperties = {
  padding: "28px 32px",
};

const h2Style: React.CSSProperties = {
  color: "#111827",
  fontSize: "22px",
  fontWeight: "700",
  margin: "0 0 16px",
};

const h3Style: React.CSSProperties = {
  color: "#374151",
  fontSize: "13px",
  fontWeight: "600",
  letterSpacing: "0.05em",
  margin: "0 0 12px",
  textTransform: "uppercase",
};

const bodyText: React.CSSProperties = {
  color: "#374151",
  fontSize: "15px",
  lineHeight: "24px",
  margin: "0 0 12px",
};

const roleCardStyle: React.CSSProperties = {
  backgroundColor: "#f9fafb",
  border: "1px solid #e5e7eb",
  borderLeft: "4px solid",
  borderRadius: "6px",
  margin: "16px 0",
  padding: "14px 16px",
};

const roleTitleStyle: React.CSSProperties = {
  color: "#111827",
  fontSize: "14px",
  fontWeight: "600",
  margin: "0 0 6px",
};

const roleDescriptionStyle: React.CSSProperties = {
  color: "#4b5563",
  fontSize: "13px",
  lineHeight: "20px",
  margin: "0",
};

const buttonStyle: React.CSSProperties = {
  backgroundColor: "#2563eb",
  borderRadius: "6px",
  color: "#ffffff",
  display: "inline-block",
  fontSize: "16px",
  fontWeight: "600",
  padding: "13px 36px",
  textDecoration: "none",
};

const expiryNote: React.CSSProperties = {
  color: "#9ca3af",
  fontSize: "12px",
  lineHeight: "18px",
  margin: "16px 0 0",
  textAlign: "center",
};

const hrStyle: React.CSSProperties = {
  borderColor: "#e5e7eb",
  borderTopWidth: "1px",
  margin: "0",
};

const featureSectionStyle: React.CSSProperties = {
  backgroundColor: "#f8fafc",
  padding: "20px 32px",
};

const featureItem: React.CSSProperties = {
  color: "#374151",
  fontSize: "13px",
  lineHeight: "20px",
  margin: "0 0 6px",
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

export default InviteUserEmail;
