'use client';
import { useTr } from '@/i18n/LocaleProvider';
import { useState } from 'react';
import { useRouter } from '@/i18n/navigation';
import Link from '@/i18n/Link';
import { Mail, Lock, Eye, EyeOff, UserPlus, Shield, User } from 'lucide-react';
import { motion } from 'framer-motion';
import { useAuthStore } from '@/store/useAuthStore';
import { authApi } from '@/lib/api';
import { trackSignUp } from '@/lib/gtm';
import { Spinner } from '@/components/ui/Spinner';
import AddressFields, { EMPTY_ADDRESS } from '@/components/account/AddressFields';
import { bdMobile } from '@/lib/phone';
import toast from 'react-hot-toast';
import styles from '../login/auth.module.css';

export default function RegisterPage() {
  const tr = useTr();
  const router = useRouter();
  const { setAuth } = useAuthStore();
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', password: '', confirmPassword: '' });
  const [address, setAddress] = useState(EMPTY_ADDRESS);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const updateField = (field: string, value: string) => setForm(prev => ({ ...prev, [field]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password !== form.confirmPassword) {
      toast.error(tr('Passwords do not match'));
      return;
    }
    if (form.password.length < 6) {
      toast.error(tr('Password must be at least 6 characters'));
      return;
    }
    const phone = address.phone.trim() ? bdMobile(address.phone) : '';
    if (phone === null) {
      toast.error(tr('Enter a valid Bangladeshi mobile number.'));
      return;
    }
    setIsLoading(true);
    try {
      const res = await authApi.register({
        phone: phone || undefined,
        district: address.district || undefined,
        address: address.address.trim() || undefined,
        email: form.email.trim(),
        password: form.password,
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
      });
      setAuth(res.data.user, res.data.token);
      trackSignUp();
      toast.success(tr('Account created'));
      router.push('/');
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string; errors?: string[] } } };
      const errorMsg =
        apiErr?.response?.data?.message ||
        apiErr?.response?.data?.errors?.[0] ||
        tr('Registration failed. Please try again or use another email.');
      toast.error(errorMsg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={styles.authPage}>
      <div className={styles.authBg} />
      <motion.div className={styles.authCard} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}>
        <div className={styles.authHeader}>
          <div className={styles.authLogo}><Shield size={28} /></div>
          <h1>{tr('Create account')}</h1>
          <p className="text-muted">{tr('Follow your orders and rate your products.')}</p>
        </div>

        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.nameRow}>
            <div className={styles.formGroup}>
              <label>{tr('First name')}</label>
              <div className={styles.inputWrap}>
                <User size={16} />
                <input type="text" className="input" value={form.firstName} onChange={e => updateField('firstName', e.target.value)} required />
              </div>
            </div>
            <div className={styles.formGroup}>
              <label>{tr('Last name')}</label>
              <div className={styles.inputWrap}>
                <User size={16} />
                <input type="text" className="input" value={form.lastName} onChange={e => updateField('lastName', e.target.value)} required />
              </div>
            </div>
          </div>

          <div className={styles.formGroup}>
            <label>{tr('Email address')}</label>
            <div className={styles.inputWrap}>
              <Mail size={16} />
              <input type="email" className="input" placeholder="you@example.com" value={form.email} onChange={e => updateField('email', e.target.value)} required />
            </div>
          </div>

          <div className={styles.formGroup}>
            <label>{tr('Password')}</label>
            <div className={styles.inputWrap}>
              <Lock size={16} />
              <input type={showPassword ? 'text' : 'password'} className="input" placeholder={tr('Create a password')} value={form.password} onChange={e => updateField('password', e.target.value)} required />
              <button type="button" className={styles.eyeBtn} onClick={() => setShowPassword(!showPassword)}>
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div className={styles.formGroup}>
            <label>{tr('Confirm password')}</label>
            <div className={styles.inputWrap}>
              <Lock size={16} />
              <input type="password" className="input" placeholder={tr('Enter the password again')} value={form.confirmPassword} onChange={e => updateField('confirmPassword', e.target.value)} required />
            </div>
          </div>

          <fieldset className={styles.optionalGroup}>
            <legend>{tr('Delivery address (optional)')}</legend>
            <p className={styles.optionalHint}>{tr('Saved to your account so checkout is filled in for you.')}</p>
            <AddressFields value={address} onChange={setAddress} groupClassName={styles.formGroup} />
          </fieldset>

          <button type="submit" className="btn btn-primary btn-lg w-full" style={{ justifyContent: 'center' }} disabled={isLoading}>
            {isLoading ? <><Spinner size={16} /> {tr('Creating account…')}</> : <><UserPlus size={18} /> {tr('Create account')}</>}
          </button>
        </form>

        <p className={styles.switchText}>
          {tr('Already have an account?')} <Link href="/auth/login">{tr('Sign in')}</Link>
        </p>
      </motion.div>
    </div>
  );
}
