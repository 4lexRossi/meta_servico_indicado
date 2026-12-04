'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Image from 'next/image';
import NextLink from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { Lock, Eye, EyeOff, CheckCircle2, AlertCircle, ArrowRight, ShieldCheck, KeyRound, Phone, Mail } from 'lucide-react';
import { formatPhone } from '@/lib/phone';

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const tokenParam = searchParams.get('token') || '';
  const phoneParam = searchParams.get('phone') || '';
  const codeParam = searchParams.get('code') || '';

  const [mode, setMode] = useState<'token' | 'sms'>(phoneParam || codeParam ? 'sms' : 'token');
  const [token, setToken] = useState(tokenParam);
  const [phone, setPhone] = useState(phoneParam);
  const [code, setCode] = useState(codeParam);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [proName, setProName] = useState<string | null>(null);
  const [isValidatingToken, setIsValidatingToken] = useState(Boolean(tokenParam));
  const [tokenError, setTokenError] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  // If token is provided in URL, pre-validate with backend
  useEffect(() => {
    if (!tokenParam) {
      setIsValidatingToken(false);
      return;
    }

    async function checkToken() {
      try {
        const res = await fetch(`/api/auth/reset-password?token=${encodeURIComponent(tokenParam)}`);
        const json = await res.json();
        if (res.ok && json.success) {
          setProName(json.proName);
          setToken(tokenParam);
        } else {
          setTokenError(json.error || 'Link de redefinição inválido ou expirado.');
        }
      } catch {
        setTokenError('Erro ao verificar o link.');
      } finally {
        setIsValidatingToken(false);
      }
    }

    checkToken();
  }, [tokenParam]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (newPassword.length < 6) {
      setFormError('A nova senha deve ter no mínimo 6 dígitos.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setFormError('As senhas digitadas não coincidem.');
      return;
    }

    if (mode === 'sms') {
      if (!phone.trim()) {
        setFormError('Informe o número de telefone.');
        return;
      }
      if (code.trim().length !== 6) {
        setFormError('Informe o código SMS de 6 dígitos completo.');
        return;
      }
    } else {
      if (!token.trim()) {
        setFormError('Token ou link de redefinição não informado.');
        return;
      }
    }

    setIsSubmitting(true);

    try {
      const payload = mode === 'sms'
        ? { phone, code: code.trim(), newPassword }
        : { token: token.trim(), newPassword };

      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const json = await res.json();

      if (res.ok && json.success) {
        setIsSuccess(true);
      } else {
        setFormError(json.error || 'Não foi possível redefinir a senha.');
      }
    } catch {
      setFormError('Erro de conexão ao tentar redefinir senha.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-teal-50/20 to-slate-100 flex flex-col justify-between">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 py-4 px-6 flex items-center justify-between">
        <NextLink href="/" className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl overflow-hidden bg-transparent">
            {/* Logo image or text */}
            <span className="font-extrabold text-slate-900 text-lg">
              Serviço<span className="text-teal-600">Indicado</span>
            </span>
          </div>
        </NextLink>
        <NextLink
          href="/painel"
          className="text-xs font-bold text-teal-700 bg-teal-50 hover:bg-teal-100 px-3 py-1.5 rounded-xl border border-teal-200 transition"
        >
          Painel do Prestador
        </NextLink>
      </header>

      {/* Main Container */}
      <main className="max-w-md w-full mx-auto px-4 py-10 flex-1 flex items-center justify-center">
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xl w-full animate-in zoom-in-95 duration-200">
          {isValidatingToken ? (
            <div className="py-10 text-center space-y-4">
              <div className="w-10 h-10 border-3 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-sm font-bold text-slate-700">Verificando link de redefinição...</p>
            </div>
          ) : isSuccess ? (
            <div className="text-center py-4 space-y-5">
              <div className="w-18 h-18 rounded-3xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-inner">
                <CheckCircle2 size={44} className="stroke-[2.5]" />
              </div>

              <div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-extrabold border border-emerald-200 mb-2">
                  <ShieldCheck size={14} className="text-emerald-600" />
                  Senha Atualizada
                </span>
                <h1 className="text-2xl font-black text-slate-900">
                  Senha Redefinida!
                </h1>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                  Sua nova senha foi salva em segurança. Você já pode acessar seu Painel com o novo acesso.
                </p>
              </div>

              <div className="pt-2">
                <NextLink
                  href="/painel"
                  className="w-full inline-flex items-center justify-center gap-2 py-3 px-6 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-extrabold text-sm shadow-lg shadow-teal-700/20 transition"
                >
                  <span>Entrar no Painel</span>
                  <ArrowRight size={16} />
                </NextLink>
              </div>
            </div>
          ) : (
            <div>
              <div className="text-center mb-6">
                <div className="w-14 h-14 rounded-2xl bg-teal-100 text-teal-700 flex items-center justify-center mx-auto mb-3 shadow-inner">
                  <KeyRound size={26} />
                </div>
                <h1 className="text-xl font-extrabold text-slate-900">
                  Criar Nova Senha
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  {proName ? `Olá, ${proName}. Digite sua nova senha abaixo.` : 'Digite sua nova senha de acesso ao Painel.'}
                </p>
              </div>

              {/* Mode switch if no token in URL */}
              {!tokenParam && (
                <div className="flex bg-slate-100 p-1 rounded-xl mb-5 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => { setMode('token'); setFormError(null); }}
                    className={`flex-1 py-2 rounded-lg transition flex items-center justify-center gap-1.5 ${
                      mode === 'token' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    <Mail size={13} />
                    <span>Link por E-mail</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setMode('sms'); setFormError(null); }}
                    className={`flex-1 py-2 rounded-lg transition flex items-center justify-center gap-1.5 ${
                      mode === 'sms' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    <Phone size={13} />
                    <span>Código por SMS</span>
                  </button>
                </div>
              )}

              {(formError || tokenError) && (
                <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                  <AlertCircle size={16} className="shrink-0" />
                  <span>{formError || tokenError}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* If mode is SMS and not in token mode */}
                {mode === 'sms' && (
                  <>
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">
                        WhatsApp / Celular com DDD
                      </label>
                      <input
                        type="tel"
                        required
                        value={formatPhone(phone)}
                        onChange={(e) => setPhone(formatPhone(e.target.value))}
                        placeholder="(00) 00000-0000"
                        maxLength={15}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">
                        Código de 6 dígitos recebido por SMS
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={6}
                        value={code}
                        onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                        placeholder="Ex: 489215"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm tracking-widest font-mono text-center font-bold outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
                      />
                    </div>
                  </>
                )}

                {/* If mode is Token and token wasn't in URL */}
                {mode === 'token' && !tokenParam && (
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">
                      Código ou Token recebido por E-mail
                    </label>
                    <input
                      type="text"
                      required
                      value={token}
                      onChange={(e) => setToken(e.target.value.trim())}
                      placeholder="Cole aqui o token recebido"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
                    />
                  </div>
                )}

                {/* New Password */}
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Nova Senha
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                      <Lock size={15} />
                    </div>
                    <input
                      type={showNewPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Mínimo de 6 dígitos"
                      className="w-full pl-9 pr-9 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 transition"
                      title={showNewPassword ? 'Ocultar senha' : 'Ver senha'}
                    >
                      {showNewPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                {/* Confirm New Password */}
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Confirmar Nova Senha
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                      <Lock size={15} />
                    </div>
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repita a nova senha"
                      className="w-full pl-9 pr-9 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 transition"
                      title={showConfirmPassword ? 'Ocultar senha' : 'Ver senha'}
                    >
                      {showConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-extrabold text-sm shadow-md shadow-teal-700/20 transition disabled:opacity-50 mt-2 flex items-center justify-center gap-2"
                >
                  {isSubmitting ? (
                    <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <span>Salvar Nova Senha</span>
                  )}
                </button>
              </form>

              <div className="mt-5 text-center">
                <NextLink
                  href="/painel"
                  className="text-xs font-bold text-slate-500 hover:text-teal-700 transition"
                >
                  Lembrou sua senha? Voltar para o Login
                </NextLink>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="py-4 text-center text-xs text-slate-400 border-t border-slate-200 bg-white">
        &copy; {new Date().getFullYear()} Serviço Indicado &bull; Painel do Prestador
      </footer>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center">
          <div className="w-8 h-8 border-3 border-teal-600 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <ResetPasswordContent />
    </Suspense>
  );
}
