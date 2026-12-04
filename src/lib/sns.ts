import { SNSClient, PublishCommand } from '@aws-sdk/client-sns';

// =============================================================================
// AWS SNS Client Configuration (Cost-effective direct transactional SMS)
// =============================================================================
const region = process.env.APP_REGION || 'sa-east-1';
const accessKeyId = process.env.APP_ACCESS_KEY_ID || '';
const secretAccessKey = process.env.APP_SECRET_ACCESS_KEY || '';

const hasAwsCredentials = Boolean(
  accessKeyId &&
  accessKeyId.trim() !== '' &&
  secretAccessKey &&
  secretAccessKey.trim() !== ''
);

let snsClient: SNSClient | null = null;

if (hasAwsCredentials) {
  try {
    snsClient = new SNSClient({
      region,
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
    });
  } catch (err) {
    console.warn('⚠️ Falha ao inicializar o cliente AWS SNS para SMS:', err);
    snsClient = null;
  }
}

export interface SendSmsResult {
  success: boolean;
  messageId?: string;
  error?: string;
  devCode?: string;
}

/**
 * Formats a raw phone string into E.164 international standard (+55XXXXXXXXXXX).
 */
export function formatToE164(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('55') && digits.length >= 12) {
    return `+${digits}`;
  }
  return `+55${digits}`;
}

/**
 * Sends a password reset SMS with a 6-digit verification code using Amazon SNS.
 */
export async function sendPasswordResetSms({
  toPhone,
  code,
  proName,
}: {
  toPhone: string;
  code: string;
  proName?: string;
}): Promise<SendSmsResult> {
  const e164Phone = formatToE164(toPhone);
  const message = `Servico Indicado: Seu codigo de recuperacao de senha e ${code}. Valido por 15 minutos.`;

  // Fallback / simulation if no SNS credentials configured
  if (!snsClient) {
    console.log(
      `\n=================================================================` +
      `\n[AWS SNS Simulação - SMS]` +
      `\nDestinatário: ${e164Phone} (${proName || 'Profissional'})` +
      `\nMensagem: ${message}` +
      `\nCódigo de Verificação: ${code}` +
      `\n=================================================================\n`
    );

    return {
      success: true,
      messageId: `simulated-sms-${Date.now()}`,
      devCode: code,
    };
  }

  try {
    const command = new PublishCommand({
      PhoneNumber: e164Phone,
      Message: message,
      MessageAttributes: {
        'AWS.SNS.SMS.SMSType': {
          DataType: 'String',
          StringValue: 'Transactional',
        },
        'AWS.SNS.SMS.SenderID': {
          DataType: 'String',
          StringValue: 'SrvIndicado',
        },
      },
    });

    const response = await snsClient.send(command);
    console.log(`[AWS SNS] SMS enviado com sucesso para ${e164Phone}. MessageId: ${response.MessageId}`);

    return {
      success: true,
      messageId: response.MessageId,
      devCode: code,
    };
  } catch (err: any) {
    console.error(`⚠️ [AWS SNS] Erro ao enviar SMS para ${e164Phone}:`, err);
    return {
      success: false,
      error: err?.message || 'Falha ao enviar SMS via AWS SNS',
      devCode: code,
    };
  }
}
