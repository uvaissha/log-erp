import nodemailer from 'nodemailer';

export class NotificationService {
  private static transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.mailtrap.io',
    port: parseInt(process.env.SMTP_PORT || '2525'),
    auth: {
      user: process.env.SMTP_USER || '',
      pass: process.env.SMTP_PASS || '',
    },
  });

  static async sendStatusChangeEmail(job: any, newStatus: string, customerEmail: string) {
    if (!customerEmail) return;

    const mailOptions = {
      from: '"Logistics ERP" <no-reply@logerp.com>',
      to: customerEmail,
      subject: `Update on your Job: ${job.jobNumber}`,
      html: `
        <div style="font-family: sans-serif; padding: 20px;">
          <h2>Shipment Status Update</h2>
          <p>Your shipment with Job Number <strong>${job.jobNumber}</strong> has changed status to: <span style="color: #4f46e5; font-weight: bold;">${newStatus.replace(/_/g, ' ')}</span></p>
          <p>You can track your shipment details in our portal.</p>
          <hr />
          <p style="font-size: 12px; color: #666;">This is an automated notification, please do not reply.</p>
        </div>
      `,
    };

    try {
      await this.transporter.sendMail(mailOptions);
      console.log(`[EMAIL] Status update sent to ${customerEmail} for job ${job.jobNumber}`);
    } catch (error) {
      console.error(`[EMAIL] Failed to send status update to ${customerEmail}:`, error);
    }
  }

  static async sendOverdueAlert(returnTracking: any, daysOverdue: number, contactEmail: string) {
    if (!contactEmail) return;

    const mailOptions = {
      from: '"Logistics ERP Alerts" <alerts@logerp.com>',
      to: contactEmail,
      subject: `URGENT: Overdue Container Alert - ${returnTracking.job?.jobNumber}`,
      html: `
        <div style="font-family: sans-serif; padding: 20px; border: 2px solid #ef4444; border-radius: 8px;">
          <h2 style="color: #ef4444;">Overdue Container Alert</h2>
          <p>The container for Job <strong>${returnTracking.job?.jobNumber}</strong> is currently <strong>${daysOverdue} days overdue</strong>.</p>
          <p>Deadline was: ${new Date(returnTracking.returnDeadline).toLocaleDateString()}</p>
          <p>Please ensure the container is returned immediately to avoid further detention charges.</p>
          <hr />
          <p style="font-size: 12px; color: #666;">Automated Alert from Logistics ERP</p>
        </div>
      `,
    };

    try {
      await this.transporter.sendMail(mailOptions);
      console.log(`[EMAIL] Overdue alert sent to ${contactEmail} for job ${returnTracking.job?.jobNumber}`);
    } catch (error) {
      console.error(`[EMAIL] Failed to send overdue alert to ${contactEmail}:`, error);
    }
  }
}
