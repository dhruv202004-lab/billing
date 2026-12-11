import React, { useContext } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { ThemeContext } from '../context/ThemeContext';

const sections = [
  {
    title: '1. Introduction',
    body: `Welcome to SmartBill. We respect your privacy and are committed to protecting the personal and business information you provide while using our billing application.\n\nThis Privacy Policy explains how SmartBill collects, uses, stores, shares, and deletes information when you use our services.\n\nBy using SmartBill, you acknowledge this Privacy Policy. Where consent is required by applicable law, we will obtain it appropriately.`,
  },
  {
    title: '2. Information We Collect',
    body: `Depending on the features you use, SmartBill may collect or process the following information.\n\n2.1 Account Information\nWhen you register or sign in using email and password, we may process:\n• Email address.\n• User account ID.\n• Authentication and account security information.\n• Account status and relevant technical records.\nPasswords are intended to be handled through secure authentication practices and should never be stored as readable plain text.\n\n2.2 Business Information\nWhen you configure your business profile, you may provide:\n• Business or shop name.\n• Business address and contact details.\n• Business logo.\n• GSTIN and other tax-related details.\n• Invoice settings and preferences.\n\n2.3 Customer and Billing Information\nTo provide billing services, SmartBill may process:\n• Customer names and contact information.\n• Product and service details.\n• Product quantities and prices.\n• Subtotals, discounts, taxes, and final amounts.\n• Invoice numbers and dates.\n• Payment status and billing history.\n• Generated invoices and PDF bill information.\nYou are responsible for ensuring that information entered into the application is accurate and that you have the appropriate authority to use customer information.\n\n2.4 Technical Information\nDepending on the application's implementation, technical information such as error logs, timestamps, and diagnostic records may be processed to maintain functionality, troubleshoot issues, and protect the service.\n\nAny analytics, advertising, or additional tracking features will be disclosed as applicable if implemented.`,
  },
  {
    title: '3. How We Use Your Information',
    body: `SmartBill may use your information to:\n• Create and manage user accounts.\n• Authenticate users and protect account access.\n• Generate and manage invoices and bills.\n• Calculate totals, discounts, and taxes.\n• Generate and download PDF invoices.\n• Store and retrieve business and customer records.\n• Enable users to share invoices through WhatsApp or other supported applications.\n• Maintain and improve application functionality.\n• Troubleshoot technical problems and prevent misuse.\n• Respond to support requests.\n• Comply with applicable legal obligations.\n\nWe will process personal information for appropriate and lawful purposes.`,
  },
  {
    title: '4. Cloud Storage',
    body: `SmartBill uses cloud-based infrastructure to store and process information required for its services.\n\nCloud Database Provider: Insert your actual cloud provider name\n\nYour information may be stored on the provider's servers according to the service configuration and applicable data protection requirements.\n\nWe take reasonable measures to protect stored information through appropriate security practices. The specific safeguards depend on the infrastructure and security features actually implemented.\n\nNo online storage system can guarantee absolute security.`,
  },
  {
    title: '5. PDF Downloads and WhatsApp Sharing',
    body: `SmartBill allows users to generate and download PDF bills and share them through WhatsApp or other supported applications.\n\nWhen you choose to share an invoice:\n• You initiate the sharing action.\n• The PDF may contain customer details, business information, product prices, taxes, and invoice totals.\n• The selected recipient may receive, download, or retain a copy.\n• WhatsApp or another selected service may process information according to its own terms and privacy policy.\n\nPlease verify the recipient before sharing a bill.\n\nOnce an invoice is shared with an external recipient or service, SmartBill may not be able to control how that copy is subsequently used or retained.`,
  },
  {
    title: '6. Sharing and Disclosure of Information',
    body: `SmartBill does not sell personal information to third parties.\n\nInformation may be disclosed in the following circumstances:\n\nService Providers: Cloud hosting, database, authentication, and other service providers may process information as necessary to operate the application.\n\nUser-Directed Sharing: Information may be shared when you choose to send or export an invoice.\n\nLegal Requirements: Information may be disclosed when required by applicable law or a valid legal request.\n\nSecurity and Protection: Information may be processed or disclosed when reasonably necessary to investigate misuse, protect the service, or address security incidents, subject to applicable law.\n\nWe will handle any additional sharing according to applicable legal requirements and our actual data practices.`,
  },
  {
    title: '7. Data Security',
    body: `We take reasonable steps to protect information from unauthorized access, alteration, disclosure, or loss.\n\nDepending on the implemented systems, security measures may include access restrictions, secure authentication, encrypted data transmission, and controlled administrative access.\n\nHowever, no method of electronic storage or transmission is completely secure. Users should protect their login credentials and maintain independent copies of important business records.`,
  },
  {
    title: '8. Data Retention',
    body: `We retain information for as long as reasonably necessary to provide the service, maintain relevant records, resolve disputes, and comply with applicable legal obligations.\n\nRetention periods may vary according to the type of information and the purpose for which it is processed.\n\nWhen information is no longer required, it will be deleted or anonymized where appropriate, subject to applicable legal retention requirements and legitimate obligations.`,
  },
  {
    title: '9. Account and Data Deletion',
    body: `Users may request deletion of their SmartBill account and associated personal information through the account deletion facility, where available, or by contacting:\n\nEmail: getsmartbill@gmail.com\n\nPublic Account Deletion Page: Insert your account deletion request URL\n\nWe will verify requests as appropriate and process them in accordance with applicable law and our deletion procedures.\n\nCertain information may need to be retained where legally required. Where applicable, such retention will be limited to the relevant purpose and period.\n\nUninstalling SmartBill from your device does not necessarily delete your account or information stored in the cloud.`,
  },
  {
    title: '10. Your Privacy Rights',
    body: `Subject to applicable law, you may request to:\n• Access your personal information.\n• Correct inaccurate information.\n• Delete personal information.\n• Withdraw consent where processing relies on consent.\n• Obtain information about relevant data-processing practices.\n• Raise a privacy complaint.\n\nTo exercise your applicable rights, contact getsmartbill@gmail.com.\n\nWe may request reasonable verification to protect your account and information.`,
  },
  {
    title: "11. Children's Privacy",
    body: `SmartBill is intended for business billing and invoice management. It is not specifically designed for children.\n\nIf you believe that personal information has been collected inappropriately from a child, please contact us so that we can review the matter and take appropriate action under applicable law.`,
  },
  {
    title: '12. Third-Party Services',
    body: `SmartBill may rely on third-party services to provide cloud storage, authentication, or external sharing functionality.\n\nThese providers may process information under their own terms and privacy policies. Users should review the applicable policies of third-party services they choose to use.\n\nSmartBill is not responsible for independent data-handling practices of third-party services outside our control.`,
  },
  {
    title: '13. International Data Processing',
    body: `Depending on the cloud provider and its configuration, information may be processed or stored in different locations.\n\nWhere applicable, we will comply with the legal requirements governing relevant data transfers and processing.`,
  },
  {
    title: '14. Changes to This Privacy Policy',
    body: `We may update this Privacy Policy to reflect changes in our services, data practices, technology, or legal requirements.\n\nUpdated versions will be published within the application or on our designated public website, together with the revised effective date.\n\nWhere required by law, we will provide notice or obtain consent for relevant changes.`,
  },
  {
    title: '15. Contact Us',
    body: `If you have questions about this Privacy Policy, your personal information, or an account deletion request, contact us:\n\nApp Name: SmartBill\nPrivacy and Support Email: getsmartbill@gmail.com\nCountry: India\n\nWe will review privacy-related questions and requests in accordance with applicable law.`,
  },
];

export default function PrivacyPolicyScreen() {
  const { colors, fs } = useContext(ThemeContext);

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: colors.background }]}
    >
      <Text style={[styles.title, { color: colors.text, fontSize: fs(24) }]}>SmartBill Privacy Policy</Text>
      <Text style={[styles.updated, { color: colors.secondaryText, fontSize: fs(12) }]}>Contact: getsmartbill@gmail.com</Text>
      <Text style={[styles.intro, { color: colors.text, fontSize: fs(14) }]}>
        Effective date: December 11, 2026
      </Text>

      {sections.map((section) => (
        <View key={section.title} style={[styles.section, { borderBottomColor: colors.border }]}>
          <Text style={[styles.heading, { color: colors.text, fontSize: fs(16) }]}>{section.title}</Text>
          <Text style={[styles.body, { color: colors.secondaryText, fontSize: fs(14) }]}>{section.body}</Text>
        </View>
      ))}

      <Text style={[styles.footer, { color: colors.secondaryText, fontSize: fs(12) }]}>By using SmartBill, you acknowledge that you have had the opportunity to review this Privacy Policy.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    paddingBottom: 36,
  },
  title: {
    fontWeight: '700',
    marginBottom: 4,
  },
  updated: {
    marginBottom: 18,
  },
  intro: {
    lineHeight: 22,
    marginBottom: 8,
  },
  section: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 16,
  },
  heading: {
    fontWeight: '700',
    marginBottom: 6,
  },
  body: {
    lineHeight: 22,
  },
  footer: {
    lineHeight: 18,
    marginTop: 20,
  },
});
