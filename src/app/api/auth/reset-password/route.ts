import { NextRequest, NextResponse } from 'next/server';
import {
  getProfessionalByResetToken,
  getProfessionalByResetCode,
  resetProfessionalPassword,
} from '@/lib/db';
import { hashPassword } from '@/lib/auth';
import { checkRateLimit, getRateLimitHeaders } from '@/lib/rate-limit';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders });
}

// GET: Validate token before rendering reset form
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const token = searchParams.get('token');

    if (!token) {
      return NextResponse.json(
        { success: false, error: 'Token não informado' },
        { status: 400, headers: corsHeaders }
      );
    }

    const pro = await getProfessionalByResetToken(token);
    if (!pro) {
      return NextResponse.json(
        { success: false, error: 'Link de redefinição inválido ou já utilizado.' },
        { status: 400, headers: corsHeaders }
      );
    }

    if (pro.resetPasswordExpires) {
      const expiresAt = new Date(pro.resetPasswordExpires).getTime();
      if (!isNaN(expiresAt) && expiresAt < Date.now()) {
        return NextResponse.json(
          { success: false, error: 'Este link de redefinição expirou. Solicite um novo link.' },
          { status: 400, headers: corsHeaders }
        );
      }
    }

    return NextResponse.json(
      {
        success: true,
        proName: pro.name,
        email: pro.email,
        phone: pro.phone,
      },
      { headers: corsHeaders }
    );
  } catch (error) {
    console.error('Error verifying reset token:', error);
    return NextResponse.json(
      { success: false, error: 'Erro ao validar link de redefinição' },
      { status: 500, headers: corsHeaders }
    );
  }
}

// POST: Execute password reset
export async function POST(request: NextRequest) {
  try {
    const rateLimit = checkRateLimit(request, {
      actionName: 'execute_reset_password',
      limit: 10,
      windowMs: 15 * 60 * 1000,
    });
    const rateLimitHeaders = getRateLimitHeaders(rateLimit);

    if (!rateLimit.success) {
      return NextResponse.json(
        { success: false, error: rateLimit.error },
        { status: 429, headers: { ...corsHeaders, ...rateLimitHeaders } }
      );
    }

    const body = await request.json();
    const token = body?.token ? String(body.token).trim() : undefined;
    const phone = body?.phone ? String(body.phone).trim() : undefined;
    const code = body?.code ? String(body.code).trim() : undefined;
    const newPassword = body?.newPassword ? String(body.newPassword).trim() : '';

    if (!newPassword || newPassword.length < 6) {
      return NextResponse.json(
        { success: false, error: 'A nova senha deve ter no mínimo 6 caracteres.' },
        { status: 400, headers: { ...corsHeaders, ...rateLimitHeaders } }
      );
    }

    let pro = null;

    if (token) {
      pro = await getProfessionalByResetToken(token);
    } else if (phone && code) {
      pro = await getProfessionalByResetCode(phone, code);
    } else {
      return NextResponse.json(
        { success: false, error: 'Informe o link de redefinição ou o telefone com o código SMS recebido.' },
        { status: 400, headers: { ...corsHeaders, ...rateLimitHeaders } }
      );
    }

    if (!pro) {
      return NextResponse.json(
        { success: false, error: 'Código ou link de redefinição inválido.' },
        { status: 400, headers: { ...corsHeaders, ...rateLimitHeaders } }
      );
    }

    if (pro.resetPasswordExpires) {
      const expiresAt = new Date(pro.resetPasswordExpires).getTime();
      if (!isNaN(expiresAt) && expiresAt < Date.now()) {
        return NextResponse.json(
          { success: false, error: 'O código ou link de redefinição expirou. Solicite um novo.' },
          { status: 400, headers: { ...corsHeaders, ...rateLimitHeaders } }
        );
      }
    }

    const passwordHash = hashPassword(newPassword);
    const updated = await resetProfessionalPassword(pro.id, passwordHash);

    if (!updated) {
      return NextResponse.json(
        { success: false, error: 'Falha ao salvar a nova senha no banco de dados.' },
        { status: 500, headers: { ...corsHeaders, ...rateLimitHeaders } }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: 'Senha redefinida com sucesso! Você já pode entrar com sua nova senha.',
      },
      { headers: { ...corsHeaders, ...rateLimitHeaders } }
    );
  } catch (error) {
    console.error('Error executing password reset:', error);
    return NextResponse.json(
      { success: false, error: 'Erro ao redefinir senha' },
      { status: 500, headers: corsHeaders }
    );
  }
}
