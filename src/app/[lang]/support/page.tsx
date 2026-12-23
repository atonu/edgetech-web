'use client';
import { useTr } from '@/i18n/LocaleProvider';
import { useState, useEffect } from 'react';
import Link from '@/i18n/Link';
import {
  MessageSquare,
  Send,
  CheckCircle2,
  Phone,
  Mail,
  MapPin,
  Clock,
  Star,
  HelpCircle,
  ShieldCheck,
  Headphones,
  ArrowRight,
} from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { feedbacksApi } from '@/lib/api';
import toast from 'react-hot-toast';
import styles from './support.module.css';

const categories = [
  { id: 'General', label: 'General Feedback' },
  { id: 'Support', label: 'Technical Support' },
  { id: 'ProductInquiry', label: 'Product Inquiry' },
  { id: 'OrderAssistance', label: 'Order Assistance' },
  { id: 'BugReport', label: 'Bug / Issue Report' },
];

const ratingWords = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

export default function SupportPage() {
  const tr = useTr();
  const { user, isAuthenticated } = useAuthStore();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    category: 'General',
    subject: '',
    message: '',
    rating: 0,
  });

  const [hoverRating, setHoverRating] = useState(0);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // Pre-fill if user is logged in
  useEffect(() => {
    if (isAuthenticated && user) {
      setFormData(prev => ({
        ...prev,
        name: prev.name || `${user.firstName || ''} ${user.lastName || ''}`.trim(),
        email: prev.email || user.email || '',
      }));
    }
  }, [isAuthenticated, user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      toast.error(tr('Please enter your name.'));
      return;
    }
    if (!formData.email.trim() || !formData.email.includes('@')) {
      toast.error(tr('Please enter a valid email address.'));
      return;
    }
    if (!formData.subject.trim()) {
      toast.error(tr('Please enter a subject.'));
      return;
    }
    if (!formData.message.trim()) {
      toast.error(tr('Please enter your message.'));
      return;
    }

    setLoading(true);
    try {
      await feedbacksApi.create({
        name: formData.name.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim() || undefined,
        category: formData.category,
        subject: formData.subject.trim(),
        message: formData.message.trim(),
        rating: formData.rating > 0 ? formData.rating : undefined,
      });

      setSubmitted(true);
      toast.success(tr('Message sent'));
    } catch (error: any) {
      const msg = error.response?.data?.message || tr('Your message was not sent. Please try again.');
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setFormData({
      name: isAuthenticated && user ? `${user.firstName || ''} ${user.lastName || ''}`.trim() : '',
      email: isAuthenticated && user ? user.email || '' : '',
      phone: '',
      category: 'General',
      subject: '',
      message: '',
      rating: 0,
    });
    setSubmitted(false);
  };

  return (
    <div className={styles.pageContainer}>
      <div className="container">
        {/* Header */}
        <header className={styles.header}>
          <div className={styles.badge}>
            <Headphones size={14} />
            <span>{tr('Customer care')}</span>
          </div>
          <h1 className={styles.title}>{tr('Support and feedback')}</h1>
          <p className={styles.subtitle}>
            {tr('Send a question, a problem or feedback. You can also call or email us.')}
          </p>
        </header>

        {/* Main Grid */}
        <div className={styles.grid}>
          {/* Form Card */}
          <div className={styles.formCard}>
            {submitted ? (
              <div className={styles.successCard}>
                <div className={styles.successIconWrap}>
                  <CheckCircle2 size={32} />
                </div>
                <h2 className={styles.successTitle}>{tr('Thank you')}</h2>
                <p className={styles.successText}>
                  {tr('We have received your message. If you need help, our team will call or email you.')}
                </p>
                <button onClick={handleReset} className={`btn btn-primary ${styles.submitBtn}`}>
                  {tr('Send another message')}
                </button>
              </div>
            ) : (
              <div>
                <h2 className={styles.cardTitle}>
                  <MessageSquare size={22} color="var(--primary)" />
                  {tr('Send us a message')}
                </h2>
                <p className={styles.cardDesc}>
                  {tr('You do not need an account.')}
                </p>

                <form onSubmit={handleSubmit} className={styles.form}>
                  {/* Category Selection */}
                  <div className={styles.formGroup}>
                    <label className={styles.label}>{tr('What is it about?')} <span className={styles.required}>*</span></label>
                    <div className={styles.categoryGroup}>
                      {categories.map(c => (
                        <button
                          key={c.id}
                          type="button"
                          className={`${styles.categoryChip} ${formData.category === c.id ? styles.categoryChipActive : ''}`}
                          onClick={() => setFormData(p => ({ ...p, category: c.id }))}
                        >
                          {tr(c.label)}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Name & Email */}
                  <div className={styles.formRow}>
                    <div className={styles.formGroup}>
                      <label className={styles.label}>
                        {tr('Full name')} <span className={styles.required}>*</span>
                      </label>
                      <input
                        type="text"
                        required
                                                className={styles.input}
                        value={formData.name}
                        onChange={e => setFormData(p => ({ ...p, name: e.target.value }))}
                      />
                    </div>

                    <div className={styles.formGroup}>
                      <label className={styles.label}>
                        {tr('Email address')} <span className={styles.required}>*</span>
                      </label>
                      <input
                        type="email"
                        required
                        placeholder="tanvir@example.com"
                        className={styles.input}
                        value={formData.email}
                        onChange={e => setFormData(p => ({ ...p, email: e.target.value }))}
                      />
                    </div>
                  </div>

                  {/* Phone & Subject */}
                  <div className={styles.formRow}>
                    <div className={styles.formGroup}>
                      <label className={styles.label}>{tr('Phone number (optional)')}</label>
                      <input
                        type="tel"
                        placeholder="+880 1XXXXXXXXX"
                        className={styles.input}
                        value={formData.phone}
                        onChange={e => setFormData(p => ({ ...p, phone: e.target.value }))}
                      />
                    </div>

                    <div className={styles.formGroup}>
                      <label className={styles.label}>
                        {tr('Subject')} <span className={styles.required}>*</span>
                      </label>
                      <input
                        type="text"
                        required
                                                className={styles.input}
                        value={formData.subject}
                        onChange={e => setFormData(p => ({ ...p, subject: e.target.value }))}
                      />
                    </div>
                  </div>

                  {/* Experience Rating */}
                  <div className={styles.formGroup}>
                    <label className={styles.label}>{tr('How was your experience? (optional)')}</label>
                    <div className={styles.ratingWrap}>
                      {[1, 2, 3, 4, 5].map(star => (
                        <button
                          key={star}
                          type="button"
                          className={`${styles.starBtn} ${(hoverRating || formData.rating) >= star ? styles.starActive : ''}`}
                          onMouseEnter={() => setHoverRating(star)}
                          onMouseLeave={() => setHoverRating(0)}
                          onClick={() => setFormData(p => ({ ...p, rating: star === p.rating ? 0 : star }))}
                          aria-label={tr(ratingWords[star])}
                        >
                          <Star size={22} fill={(hoverRating || formData.rating) >= star ? '#f59e0b' : 'none'} />
                        </button>
                      ))}
                      <span className={styles.ratingLabel}>
                        {formData.rating > 0 && tr(ratingWords[formData.rating])}
                      </span>
                    </div>
                  </div>

                  {/* Message */}
                  <div className={styles.formGroup}>
                    <label className={styles.label}>
                      {tr('Your message')} <span className={styles.required}>*</span>
                    </label>
                    <textarea
                      required
                      placeholder={tr('Write your question or problem in detail')}
                      className={styles.textarea}
                      value={formData.message}
                      onChange={e => setFormData(p => ({ ...p, message: e.target.value }))}
                    />
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={loading}
                    className={`btn btn-primary ${styles.submitBtn}`}
                  >
                    {loading ? (
                      tr('Sending…')
                    ) : (
                      <>
                        {tr('Send')} <Send size={16} />
                      </>
                    )}
                  </button>
                </form>
              </div>
            )}
          </div>

          {/* Side Info Cards */}
          <div className={styles.sideColumn}>
            {/* Quick Contact Card */}
            <div className={styles.infoCard}>
              <h3 className={styles.infoCardTitle}>
                <Phone size={18} color="var(--primary)" />
                {tr('Contact us directly')}
              </h3>
              <ul className={styles.channelList}>
                <li className={styles.channelItem}>
                  <div className={styles.channelIcon}>
                    <Phone size={18} />
                  </div>
                  <div>
                    <p className={styles.channelLabel}>{tr('Helpline')}</p>
                    <a href="tel:+8801329661250" className={styles.channelValue}>
                      +880 1329-661250
                    </a>
                    <p className={styles.channelSub}>{tr('Sat – Thu: 9:00 AM – 8:00 PM')}</p>
                  </div>
                </li>

                <li className={styles.channelItem}>
                  <div className={styles.channelIcon}>
                    <Mail size={18} />
                  </div>
                  <div>
                    <p className={styles.channelLabel}>{tr('Email')}</p>
                    <a href="mailto:info@edgetech.com.bd" className={styles.channelValue}>
                      info@edgetech.com.bd
                    </a>
                  </div>
                </li>

                <li className={styles.channelItem}>
                  <div className={styles.channelIcon}>
                    <MapPin size={18} />
                  </div>
                  <div>
                    <p className={styles.channelLabel}>{tr('Office')}</p>
                    <p className={styles.channelValue}>Mirpur-2, Dhaka 1216</p>
                    <p className={styles.channelSub}>373, South Monipur</p>
                  </div>
                </li>
              </ul>
            </div>

            {/* Quick FAQs */}
            <div className={styles.infoCard}>
              <h3 className={styles.infoCardTitle}>
                <HelpCircle size={18} color="var(--primary)" />
                {tr('Common questions')}
              </h3>
              <div className={styles.faqItem}>
                <h4 className={styles.faqQ}>{tr('How long is the warranty?')}</h4>
                <p className={styles.faqA}>
                  {tr('The warranty length is on each product page.')}
                </p>
              </div>
              <div className={styles.faqItem}>
                <h4 className={styles.faqQ}>{tr('Do you install cameras in Dhaka?')}</h4>
                <p className={styles.faqA}>
                  {tr('Yes. Our technicians do the wiring, mounting and network setup.')}
                </p>
              </div>
              <div className={styles.faqItem}>
                <h4 className={styles.faqQ}>{tr('Where can I see my order?')}</h4>
                <p className={styles.faqA}>
                  {tr('Sign in and open')} <Link href="/account/orders" style={{ color: 'var(--primary)', textDecoration: 'underline' }}>{tr('My orders')}</Link>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
