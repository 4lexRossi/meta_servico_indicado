import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { getProfessionalByEmailOrPhone, setProfessionalResetToken } from '@/lib/db';
import { sendPasswordResetEmail } from '@/lib/ses';
import { sendPasswordResetSms } from '@/lib/sns';
import { checkRateLimit, getRateLimitHeaders } from '@/lib/rate-limit';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders });
}

function maskEmail(email: string): string {
  const [user, domain] = email.split('@');
  if (!domain) return email;
  const visible = user.slice(0, 2);
  return `${visible}***@${domain}`;
}

function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 4) return phone;
  const end = digits.slice(-4);
  const ddd = digits.slice(0, 2);
  return `(${ddd}) *****-${end}`;
}

export async function POST(request: NextRequest) {
  try {
    const rateLimit = checkRateLimit(request, {
      actionName: 'forgot_password',
      limit: 6,
      windowMs: 10 * 60 * 1000,
    });
    const rateLimitHeaders = getRateLimitHeaders(rateLimit);

    if (!rateLimit.success) {
      return NextResponse.json(
        { success: false, error: rateLimit.error },
        { status: 429, headers: { ...corsHeaders, ...rateLimitHeaders } }
      );
    }

    const body = await request.json();
    const identifier = body?.identifier ? String(body.identifier).trim() : '';
    const preferredMethod = body?.method as 'email' | 'sms' | undefined;

    if (!identifier) {
      return NextResponse.json(
        { success: false, error: 'Por favor, informe seu e-mail ou WhatsApp cadastrado.' },
        { status: 400, headers: { ...corsHeaders, ...rateLimitHeaders } }
      );
    }

    const pro = await getProfessionalByEmailOrPhone(identifier);
    if (!pro) {
      return NextResponse.json(
        {
          success: false,
          error: 'Nenhuma conta de profissional encontrada com estes dados. Verifique o número ou e-mail digitado.',
        },
        { status: 404, headers: { ...corsHeaders, ...rateLimitHeaders } }
      );
    }

    // Decide delivery channel:
    // If user explicitly asked for SMS or has no email, use SMS
    // Otherwise use Email via AWS SES
    const useSms = preferredMethod === 'sms' || (!pro.email && Boolean(pro.phone));

    if (useSms) {
      if (!pro.phone) {
        return NextResponse.json(
          { success: false, error: 'Este perfil não possui um número de telefone cadastrado.' },
          { status: 400, headers: { ...corsHeaders, ...rateLimitHeaders } }
        );
      }

      // Generate 6-digit verification code for SMS
      const smsCode = Math.floor(100000 + Math.random() * 900000).toString();
      const resetToken = crypto.randomBytes(24).toString('hex');
      const expires = new Date(Date.now() + 15 * 60 * 1000).toISOString(); // 15 minutes

      await setProfessionalResetToken(pro.id, resetToken, expires, smsCode);

      const smsResult = await sendPasswordResetSms({
        toPhone: pro.phone,
        code: smsCode,
        proName: pro.name,
      });

      return NextResponse.json(
        {
          success: true,
          channel: 'sms',
          targetMasked: maskPhone(pro.phone),
          phone: pro.phone,
          hasEmail: Boolean(pro.email),
          message: `Código de recuperação enviado por SMS para ${maskPhone(pro.phone)}.`,
          smsSent: smsResult.success,
          devCode: smsResult.devCode,
        },
        { headers: { ...corsHeaders, ...rateLimitHeaders } }
      );
    }

    // Email delivery via AWS SES
    if (!pro.email) {
      return NextResponse.json(
        {
          success: false,
          error: 'Este perfil não possui e-mail cadastrado. Escolha a opção de envio por SMS.',
        },
        { status: 400, headers: { ...corsHeaders, ...rateLimitHeaders } }
      );
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const expires = new Date(Date.now() + 60 * 60 * 1000).toISOString(); // 1 hour

    await setProfessionalResetToken(pro.id, resetToken, expires);

    const baseUrl = request.nextUrl.origin || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    const emailResult = await sendPasswordResetEmail({
      toEmail: pro.email,
      proName: pro.name,
      token: resetToken,
      baseUrl,
    });

    return NextResponse.json(
      {
        success: true,
        channel: 'email',
        targetMasked: maskEmail(pro.email),
        hasPhone: Boolean(pro.phone),
        message: `Link de redefinição de senha enviado para ${maskEmail(pro.email)}.`,
        emailSent: emailResult.success,
        verificationLink: emailResult.verificationLink,
      },
      { headers: { ...corsHeaders, ...rateLimitHeaders } }
    );
  } catch (error) {
    console.error('Error handling forgot password:', error);
    return NextResponse.json(
      { success: false, error: 'Erro ao processar solicitação de recuperação de senha' },
      { status: 500, headers: corsHeaders }
    );
  }
}
