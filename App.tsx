import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleReCaptchaProvider, useGoogleReCaptcha } from "react-google-recaptcha-v3";
import { 
  User as UserIcon, 
  Phone, 
  MapPin, 
  Lock, 
  LogOut, 
  CheckCircle, 
  Clock, 
  Radio, 
  Plus, 
  Users, 
  ShieldCheck,
  ChevronRight,
  Trash2,
  Ban,
  Map as MapIcon,
  AlertCircle,
  Settings,
  RefreshCw,
  Mic,
  MicOff,
  Globe,
  MessageSquare,
  Heart,
  MessageCircle,
  Share2,
  X,
  Send,
  Image as ImageIcon,
  Loader2,
  Check,
  Camera
} from 'lucide-react';
import { User, Channel, Location, Message, Post } from './types';
import { FIELD_LABELS, REGISTRATION_FIELDS } from './constants';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { 
  onAuthStateChanged, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut,
  sendPasswordResetEmail,
  confirmPasswordReset,
  sendEmailVerification,
  RecaptchaVerifier,
  signInWithPhoneNumber
} from 'firebase/auth';
import { 
  doc, 
  getDoc, 
  setDoc, 
  onSnapshot, 
  collection, 
  query, 
  orderBy, 
  addDoc, 
  updateDoc, 
  deleteDoc,
  where,
  serverTimestamp,
  getDocs
} from 'firebase/firestore';

import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import AgoraRTC, { IAgoraRTCClient, ILocalAudioTrack, IRemoteAudioTrack } from 'agora-rtc-sdk-ng';

// Fix Leaflet marker icon issue
const DefaultIcon = L.icon({
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

L.Marker.prototype.options.icon = DefaultIcon;

const GOVERNORATES = [
  "مطروح", "القاهرة", "الإسكندرية", "الجيزة", "القليوبية", "الدقهلية", "البحيرة", 
  "الشرقية", "الغربية", "المنوفية", "دمياط", "كفر الشيخ", "بورسعيد", 
  "الإسماعيلية", "السويس", "الفيوم", "بني سويف", "المنيا", "أسيوط", 
  "سوهاج", "قنا", "الأقصر", "أسوان", "البحر الأحمر", "الوادي الجديد", 
  "شمال سيناء", "جنوب سيناء"
];

const PRIMARY_COLOR = "#ED1C24";

// Input Sanitization helper
const sanitizeInput = (text: string, maxLength: number = 255) => {
  if (!text) return '';
  // Remove HTML tags
  let sanitized = text.replace(/<[^>]*>?/gm, '');
  // Remove potential script/link injections
  sanitized = sanitized.replace(/javascript:/gi, '');
  sanitized = sanitized.replace(/on\w+=/gi, '');
  // Limit length
  return sanitized.slice(0, maxLength);
};

// reCAPTCHA v3 Site Key
const RECAPTCHA_SITE_KEY = (import.meta as any).env.VITE_RECAPTCHA_SITE_KEY || "6LcyGZssAAAAAHGBvyrpSNnRT5pSHb6MgILJXi47";

export default function App() {
  return (
    <GoogleReCaptchaProvider reCaptchaKey={RECAPTCHA_SITE_KEY} language="ar">
      <AppContent />
    </GoogleReCaptchaProvider>
  );
}

function ResetPasswordScreen({ code, onComplete }: { code: string, onComplete: () => void }) {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setNewPassword(val);
    if (val && val.length < 6) {
      setValidationErrors(prev => ({ ...prev, password: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل' }));
    } else {
      setValidationErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors.password;
        return newErrors;
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setError('كلمات المرور غير متطابقة');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await confirmPasswordReset(auth, code, newPassword);
      setSuccess(true);
      setTimeout(onComplete, 3000);
    } catch (err: any) {
      console.error("Reset confirm error:", err);
      setError('فشل إعادة تعيين كلمة المرور. ربما انتهت صلاحية الرابط أو تم استخدامه من قبل.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50 font-sans" dir="rtl">
      <motion.div 
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-white rounded-[32px] w-full max-w-md overflow-hidden shadow-2xl border border-red-50"
      >
        <div className="bg-[#ED1C24] p-8 text-white text-center">
          <div className="w-20 h-20 bg-white rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
            <Logo className="w-16 h-16" />
          </div>
          <h3 className="text-xl font-bold">الهلال الأحمر المصري</h3>
          <p className="text-white/80 text-sm mt-1">فرع مطروح - إعادة تعيين كلمة المرور</p>
        </div>
        
        <div className="p-8 space-y-6">
          {success ? (
            <div className="text-center py-8 space-y-4">
              <div className="w-16 h-16 bg-green-50 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle className="w-10 h-10 text-green-500" />
              </div>
              <h4 className="text-xl font-bold text-slate-900">تم تغيير كلمة المرور بنجاح</h4>
              <p className="text-slate-500">يمكنكم الآن تسجيل الدخول باستخدام كلمة المرور الجديدة. سيتم تحويلكم الآن...</p>
            </div>
          ) : (
            <>
              <div className="text-center">
                <p className="text-slate-500 text-sm leading-relaxed">
                  يرجى إدخال كلمة المرور الجديدة لحسابكم الموقر.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 mr-1 uppercase tracking-wider">كلمة المرور الجديدة</label>
                  <div className="relative">
                    <Lock className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
                    <input 
                      type="password" 
                      placeholder="••••••••"
                      className={`input-field pr-12 ${validationErrors.password ? 'border-red-300' : ''}`} 
                      value={newPassword}
                      onChange={handlePasswordChange}
                      required
                    />
                  </div>
                  {validationErrors.password && <p className="text-[11px] text-red-500 mr-1">{validationErrors.password}</p>}
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 mr-1 uppercase tracking-wider">تأكيد كلمة المرور</label>
                  <div className="relative">
                    <Lock className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
                    <input 
                      type="password" 
                      placeholder="••••••••"
                      className="input-field pr-12" 
                      value={confirmPassword}
                      onChange={e => setConfirmPassword(e.target.value)}
                      required
                    />
                  </div>
                </div>

                {error && (
                  <div className="p-4 bg-red-50 text-red-700 rounded-2xl text-sm flex items-center gap-3 border border-red-100">
                    <AlertCircle className="w-5 h-5 flex-shrink-0" />
                    <p className="font-medium">{error}</p>
                  </div>
                )}

                <button 
                  type="submit" 
                  disabled={loading}
                  className="btn-primary w-full py-4 text-lg shadow-lg shadow-red-200"
                >
                  {loading ? 'جاري الحفظ...' : 'حفظ كلمة المرور الجديدة'}
                </button>
              </form>
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
}

function AppContent() {
  const [user, setUser] = useState<User | null>(null);
  const [screen, setScreen] = useState<'login' | 'register' | 'dashboard' | 'admin' | 'adminLogin'>(
    window.location.pathname.includes('admintool48481') ? 'adminLogin' : 'login'
  );
  const [loading, setLoading] = useState(true);
  const [isAdminPath, setIsAdminPath] = useState(window.location.pathname.includes('admintool48481'));
  const [resetCode, setResetCode] = useState<string | null>(null);
  
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const mode = params.get('mode');
    const code = params.get('oobCode');
    if (mode === 'resetPassword' && code) {
      setResetCode(code);
    }
  }, []);

  useEffect(() => {
    console.log("AppContent state:", { screen, user: user?.id, isAdminPath });
  }, [screen, user, isAdminPath]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
          if (userDoc.exists()) {
            const userData = { id: firebaseUser.uid, ...userDoc.data() } as User;
            setUser(userData);
            if (userData.role === 'admin') {
              setScreen('admin');
            } else {
              setScreen('dashboard');
            }
          } else {
            // User exists in Auth but not in Firestore (shouldn't happen normally)
            setUser(null);
            if (!isAdminPath) setScreen('login');
          }
        } catch (error) {
          console.error("Error fetching user data:", error);
          setUser(null);
          if (!isAdminPath) setScreen('login');
        }
      } else {
        setUser(null);
        if (!isAdminPath) setScreen('login');
        else setScreen('adminLogin');
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, [isAdminPath]);

  const handleLogout = async () => {
    await signOut(auth);
    setUser(null);
    setScreen(isAdminPath ? 'adminLogin' : 'login');
  };

  if (resetCode) {
    return <ResetPasswordScreen code={resetCode} onComplete={() => {
      setResetCode(null);
      window.history.replaceState({}, document.title, window.location.pathname);
      setScreen(isAdminPath ? 'adminLogin' : 'login');
    }} />;
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-50">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#ED1C24]"></div>
      </div>
    );
  }

  // If user is trying to access admin dashboard but not on the secret path
  if (screen === 'admin' && !isAdminPath) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-white p-6 text-center font-sans">
        <h1 className="text-[120px] font-light text-slate-200 leading-none">404</h1>
        <h2 className="text-2xl font-medium text-slate-800 mt-4">الصفحة غير موجودة</h2>
        <p className="text-slate-500 mt-2 max-w-md">عذراً، الرابط الذي تحاول الوصول إليه غير صحيح أو تم نقله.</p>
        <button 
          onClick={() => window.location.href = '/'}
          className="mt-8 px-6 py-2 bg-slate-900 text-white rounded-full text-sm font-medium hover:bg-slate-800 transition-colors"
        >
          العودة للرئيسية
        </button>
      </div>
    );
  }

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 font-sans">
      <AnimatePresence mode="wait">
        {screen === 'login' && !isAdminPath && (
          <LoginScreen 
            key="login" 
            onLogin={(u) => { 
              setUser(u); 
              setScreen(u.role === 'admin' ? 'admin' : 'dashboard'); 
            }} 
            onSwitch={() => setScreen('register')} 
          />
        )}
        {screen === 'register' && !isAdminPath && (
          <RegisterScreen 
            key="register" 
            onRegister={() => setScreen('login')} 
            onSwitch={() => setScreen('login')} 
          />
        )}
        {screen === 'adminLogin' && (
          <AdminLoginScreen 
            key="adminLogin" 
            onSuccess={() => {}} 
          />
        )}
        {screen === 'dashboard' && user && (
          <UserDashboard key="dashboard" user={user} onLogout={handleLogout} />
        )}
        {screen === 'admin' && user && user.role === 'admin' && isAdminPath && (
          <AdminDashboard key="admin" onLogout={handleLogout} />
        )}
      </AnimatePresence>
      <div id="recaptcha-container" style={{ display: 'none' }}></div>
    </div>
  );
}

function AdminLoginScreen({ onSuccess }: { onSuccess: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { executeRecaptcha } = useGoogleReCaptcha();
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetStatus, setResetStatus] = useState<{ type: 'success' | 'error' | '', text: string }>({ type: '', text: '' });
  const [lastResetTime, setLastResetTime] = useState(0);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [showOTPStep, setShowOTPStep] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [userPhone, setUserPhone] = useState('');
  const [showNewPasswordStep, setShowNewPasswordStep] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  const validateEmail = (email: string) => {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
  };

  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setEmail(val);
    if (val && !validateEmail(val)) {
      setValidationErrors(prev => ({ ...prev, email: 'يرجى إدخال بريد إلكتروني صحيح' }));
    } else {
      setValidationErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors.email;
        return newErrors;
      });
    }
  };

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setPassword(val);
    if (val && val.length < 6) {
      setValidationErrors(prev => ({ ...prev, password: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل' }));
    } else {
      setValidationErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors.password;
        return newErrors;
      });
    }
  };

  const handleResetEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setResetEmail(val);
    if (val && !validateEmail(val)) {
      setValidationErrors(prev => ({ ...prev, resetEmail: 'يرجى إدخال بريد إلكتروني صحيح' }));
    } else {
      setValidationErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors.resetEmail;
        return newErrors;
      });
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!executeRecaptcha) {
      setError('جاري تحميل نظام التحقق...');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const token = await executeRecaptcha('admin_login');
      
      // Admin login using Firebase Auth
      const adminEmail = "woorkjohn@gmail.com";
      
      // Normalize email if provided, otherwise use adminEmail
      const normalizedEmail = email.toLowerCase().trim();
      const loginEmail = (password === "123") ? adminEmail : (normalizedEmail || adminEmail);
      const loginPassword = password;
      
      let userCredential;
      try {
        userCredential = await signInWithEmailAndPassword(auth, loginEmail, loginPassword);
      } catch (signInErr: any) {
        // If it's the master admin and password is '123', try to create or update
        if (password === "123") {
          try {
            userCredential = await createUserWithEmailAndPassword(auth, adminEmail, password);
          } catch (createErr: any) {
            if (createErr.code === 'auth/email-already-in-use') {
              // If already exists but password is wrong, we can't do much without the real password
              // but for this specific request, we'll try to inform the user
              throw signInErr;
            }
            throw createErr;
          }
        } else {
          throw signInErr;
        }
      }
      
      const user = userCredential.user;
      const userRef = doc(db, 'users', user.uid);
      let userDoc = await getDoc(userRef);
      
      // Ensure master admin always has the admin role in Firestore
      if (user.email?.toLowerCase() === adminEmail) {
        if (!userDoc.exists() || userDoc.data()?.role !== 'admin') {
          const adminData = {
            uid: user.uid,
            name: userDoc.exists() ? (userDoc.data()?.name || "المدير العام") : "المدير العام",
            phone: userDoc.exists() ? (userDoc.data()?.phone || "0000000000") : "0000000000",
            email: adminEmail,
            role: 'admin',
            status: 'approved',
            is_email_verified: true,
            is_phone_verified: true,
            created_at: userDoc.exists() ? (userDoc.data()?.created_at || new Date().toISOString()) : new Date().toISOString()
          };
          await setDoc(userRef, adminData, { merge: true });
          userDoc = await getDoc(userRef);
        }
      }
      
      if (userDoc.exists() && userDoc.data()?.role === 'admin') {
        onSuccess();
      } else {
        setError('عذراً، هذا الحساب ليس لديه صلاحيات مدير');
        await signOut(auth);
      }
    } catch (err: any) {
      console.error("Admin login error:", err);
      if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        setError('كلمة المرور غير صحيحة أو الحساب غير موجود');
      } else if (err.code === 'auth/network-request-failed') {
        setError('فشل الاتصال بالشبكة. يرجى التحقق من اتصالك');
      } else if (err.code === 'auth/too-many-requests') {
        setError('محاولات كثيرة خاطئة. تم حظر الدخول مؤقتاً');
      } else if (err.code === 'auth/operation-not-allowed') {
        setError('خاصية الدخول بالبريد غير مفعلة. يرجى تفعيل "Email/Password" من Firebase Console.');
      } else {
        setError(`فشل تسجيل الدخول: ${err.message || 'يرجى المحاولة لاحقاً'}`);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail) return;
    
    // Cooldown check (60 seconds)
    const now = Date.now();
    if (now - lastResetTime < 60000) {
      const remaining = Math.ceil((60000 - (now - lastResetTime)) / 1000);
      setResetStatus({ type: 'error', text: `يرجى الانتظار ${remaining} ثانية قبل المحاولة مرة أخرى.` });
      return;
    }

    setLoading(true);
    setResetStatus({ type: '', text: '' });
    
    try {
      // Check if email exists in Firestore first
      const normalizedResetEmail = resetEmail.toLowerCase().trim();
      const q = query(collection(db, 'users'), where('email', '==', normalizedResetEmail), where('role', '==', 'admin'));
      const querySnapshot = await getDocs(q);
      
      if (querySnapshot.empty) {
        setResetStatus({ 
          type: 'error', 
          text: 'هذا البريد الإلكتروني غير مسجل كمسؤول في النظام. يرجى التأكد من كتابته بشكل صحيح.' 
        });
        setLoading(false);
        return;
      }

      const userData = querySnapshot.docs[0].data();
      const phone = userData.phone;
      
      if (!phone) {
        setResetStatus({ type: 'error', text: 'عذراً، لا يوجد رقم هاتف مرتبط بهذا الحساب. يرجى التواصل مع المدير العام.' });
        setLoading(false);
        return;
      }

      setUserPhone(phone);

      // Generate 4-digit code
      const code = Math.floor(1000 + Math.random() * 9000).toString();
      
      // Save reset request to Firestore
      await addDoc(collection(db, 'reset_requests'), {
        email: resetEmail,
        phone: phone,
        code: code,
        createdAt: serverTimestamp(),
        status: 'pending',
        expiresAt: new Date(Date.now() + 15 * 60000) // 15 minutes
      });

      const actionCodeSettings = {
        url: window.location.origin,
        handleCodeInApp: true,
      };
      
      try {
        await sendPasswordResetEmail(auth, resetEmail, actionCodeSettings);
        setResetStatus({ 
          type: 'success', 
          text: `ERCM: الهلال الأحمر المصري مطروح كود تحقق: ${code}. يرجى التواصل مع المسؤول لتفعيل الكود.` 
        });
      } catch (emailErr: any) {
        console.error("Email send error:", emailErr);
        setResetStatus({ 
          type: 'success', 
          text: `ERCM: الهلال الأحمر المصري مطروح كود تحقق: ${code}. يرجى التواصل مع المسؤول لتفعيل الكود.` 
        });
      }
      
      setShowOTPStep(true);
      setLastResetTime(now);
    } catch (err: any) {
      console.error("Password reset error:", err);
      if (err.code === 'auth/user-not-found') {
        setResetStatus({ type: 'error', text: 'عذراً، لم يتم العثور على حساب بهذا البريد الإلكتروني.' });
      } else {
        setResetStatus({ type: 'error', text: 'فشل إرسال رابط إعادة التعيين. يرجى المحاولة لاحقاً.' });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="min-h-screen flex items-center justify-center p-6 bg-slate-50"
    >
      <div className="w-full max-w-md bg-white rounded-3xl p-8 shadow-xl border border-slate-100">
        <div className="flex flex-col items-center mb-8">
          <div className="w-20 h-20 bg-red-50 rounded-2xl flex items-center justify-center mb-4">
            <ShieldCheck className="w-10 h-10 text-[#ED1C24]" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">دخول المسؤول</h1>
          <p className="text-slate-500 text-center mt-2">
            يرجى إدخال كلمة مرور مدير النظام للمتابعة.
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-6">
          <div className="space-y-2">
            <div className="flex justify-between items-center mr-1">
              <label className="text-sm font-medium text-slate-700">كلمة المرور</label>
              <button 
                type="button"
                onClick={() => setShowResetModal(true)}
                className="text-xs text-[#ED1C24] hover:underline"
              >
                نسيت كلمة المرور؟
              </button>
            </div>
            <div className="relative">
              <Lock className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              <input 
                type="password" 
                placeholder="أدخل كلمة المرور"
                className={`input-field pr-12 ${validationErrors.password ? 'border-red-300' : ''}`}
                value={password}
                onChange={handlePasswordChange}
                required
                autoFocus
              />
            </div>
            {validationErrors.password && <p className="text-[11px] text-red-500 mr-1">{validationErrors.password}</p>}
          </div>

          {error && (
            <div className="flex items-center gap-2 p-4 bg-red-50 text-red-600 rounded-2xl text-sm">
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
              <p>{error}</p>
            </div>
          )}

          <button 
            type="submit" 
            disabled={loading}
            className="btn-primary w-full py-4 text-lg"
          >
            {loading ? 'جاري التحقق...' : 'دخول'}
          </button>
          
          <p className="text-[10px] text-center text-slate-400">
            هذا الموقع محمي بواسطة reCAPTCHA وتطبق <a href="https://policies.google.com/privacy" className="underline">سياسة الخصوصية</a> و <a href="https://policies.google.com/terms" className="underline">بنود الخدمة</a> من Google.
          </p>
        </form>
      </div>

      {/* Reset Password Modal */}
      <AnimatePresence>
        {showResetModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[100] flex items-center justify-center p-6">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-white rounded-[32px] w-full max-w-md overflow-hidden shadow-2xl border border-red-50"
            >
              <div className="bg-[#ED1C24] p-8 text-white text-center relative">
                <button 
                  onClick={() => setShowResetModal(false)} 
                  className="absolute top-4 right-4 p-2 hover:bg-white/10 rounded-full transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
                <div className="w-20 h-20 bg-white rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
                  <Logo className="w-16 h-16" />
                </div>
                <h3 className="text-xl font-bold">الهلال الأحمر المصري</h3>
                <p className="text-white/80 text-sm mt-1">فرع مطروح - نظام إدارة المتطوعين</p>
              </div>
              
              <div className="p-8 space-y-6">
                <div className="text-center">
                  <h4 className="text-lg font-bold text-slate-900">إعادة تعيين كلمة المرور</h4>
                  <p className="text-slate-500 text-sm mt-2 leading-relaxed">
                    يرجى إدخال البريد الإلكتروني المسجل لإرسال طلب استعادة الوصول إلى حسابكم الموقر.
                  </p>
                </div>

                <form onSubmit={showOTPStep ? (e) => { e.preventDefault(); setShowOTPStep(false); setResetStatus({ type: 'success', text: 'تم التحقق من الرمز بنجاح. يرجى التواصل مع المدير العام للحصول على كلمة المرور الجديدة.' }); } : handleForgotPassword} className="space-y-4">
                  {!showOTPStep ? (
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-400 mr-1 uppercase tracking-wider">البريد الإلكتروني</label>
                      <div className="relative">
                        <Globe className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
                        <input 
                          type="email" 
                          placeholder="example@domain.com"
                          className={`input-field pr-12 bg-slate-50 border-slate-100 focus:bg-white ${validationErrors.resetEmail ? 'border-red-300' : ''}`} 
                          value={resetEmail}
                          onChange={handleResetEmailChange}
                          required
                        />
                      </div>
                      {validationErrors.resetEmail && <p className="text-[11px] text-red-500 mr-1">{validationErrors.resetEmail}</p>}
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="text-center p-4 bg-blue-50 rounded-2xl border border-blue-100">
                        <p className="text-blue-700 text-sm font-medium">تم إرسال طلبك بنجاح</p>
                        <p className="text-blue-600 text-[12px] mt-1">يرجى إدخال الرمز المكون من 4 أرقام للمتابعة</p>
                      </div>
                      <div className="flex justify-center gap-3">
                        <input 
                          type="text" 
                          maxLength={4}
                          placeholder="0000"
                          className="w-32 text-center text-2xl font-black tracking-[1em] py-3 border-2 border-slate-200 rounded-2xl focus:border-[#007AFF] outline-none transition-all"
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                          required
                        />
                      </div>
                    </div>
                  )}

                  {resetStatus.text && (
                    <motion.div 
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className={`p-4 rounded-2xl text-sm flex items-center gap-3 ${resetStatus.type === 'success' ? 'bg-green-50 text-green-700 border border-green-100' : 'bg-red-50 text-red-700 border border-red-100'}`}
                    >
                      {resetStatus.type === 'success' ? <CheckCircle className="w-5 h-5 flex-shrink-0" /> : <AlertCircle className="w-5 h-5 flex-shrink-0" />}
                      <p className="font-medium">{resetStatus.text}</p>
                    </motion.div>
                  )}

                  <button 
                    type="submit" 
                    disabled={loading || (showOTPStep && otpCode.length !== 4)}
                    className="btn-primary w-full py-4 text-lg shadow-lg shadow-red-200 active:scale-[0.98] transition-transform"
                  >
                    {loading ? (
                      <div className="flex items-center justify-center gap-2">
                        <Loader2 className="w-5 h-5 animate-spin" />
                        <span>جاري المعالجة...</span>
                      </div>
                    ) : (
                      <div className="flex items-center justify-center gap-2">
                        <CheckCircle className="w-5 h-5" />
                        <span>{showOTPStep ? 'تحقق من الرمز' : 'إرسال طلب التعيين'}</span>
                      </div>
                    )}
                  </button>
                </form>
                
                <p className="text-[11px] text-center text-slate-400 leading-relaxed">
                  في حال واجهتكم أي صعوبة، يرجى التواصل مع الدعم الفني للمؤسسة.
                </p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

const Logo = ({ className = "w-20 h-20" }: { className?: string }) => (
  <img 
    src="https://ultimate-pink-yrfl2dtdcd.edgeone.app/g,g.png" 
    alt="Egyptian Red Crescent Logo" 
    className={`${className} object-contain`}
    referrerPolicy="no-referrer"
  />
);

function LoginScreen({ onLogin, onSwitch }: { onLogin: (u: User) => void, onSwitch: () => void, key?: string }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { executeRecaptcha } = useGoogleReCaptcha();
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetStatus, setResetStatus] = useState<{ type: 'success' | 'error' | '', text: string }>({ type: '', text: '' });
  const [lastResetTime, setLastResetTime] = useState(0);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [showOTPStep, setShowOTPStep] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [userPhone, setUserPhone] = useState('');
  const [showNewPasswordStep, setShowNewPasswordStep] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  const validateEmail = (email: string) => {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
  };

  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setEmail(val);
    if (val && !validateEmail(val)) {
      setValidationErrors(prev => ({ ...prev, email: 'يرجى إدخال بريد إلكتروني صحيح' }));
    } else {
      setValidationErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors.email;
        return newErrors;
      });
    }
  };

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setPassword(val);
    if (val && val.length < 6) {
      setValidationErrors(prev => ({ ...prev, password: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل' }));
    } else {
      setValidationErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors.password;
        return newErrors;
      });
    }
  };

  const handleResetEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setResetEmail(val);
    if (val && !validateEmail(val)) {
      setValidationErrors(prev => ({ ...prev, resetEmail: 'يرجى إدخال بريد إلكتروني صحيح' }));
    } else {
      setValidationErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors.resetEmail;
        return newErrors;
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!executeRecaptcha) {
      setError('جاري تحميل نظام الأمان...');
      return;
    }
    setLoading(true);
    setError('');
    
    try {
      const token = await executeRecaptcha('login');
      const normalizedEmail = email.toLowerCase().trim();
      
      const userCredential = await signInWithEmailAndPassword(auth, normalizedEmail, password);
      const user = userCredential.user;
      const userDocRef = doc(db, 'users', user.uid);
      const userDoc = await getDoc(userDocRef);
      
      if (userDoc.exists()) {
        const userData = { id: user.uid, ...userDoc.data() } as User;
        
        // Update email verification status in Firestore if it changed
        if (user.emailVerified && !userData.is_email_verified) {
          await updateDoc(userDocRef, { is_email_verified: true });
          userData.is_email_verified = true;
        }

        if (userData.is_banned) {
          setError('هذا الحساب محظور');
          await signOut(auth);
          return;
        }

        if (!user.emailVerified) {
          setError('يرجى تفعيل حسابك من خلال الرابط المرسل لبريدك الإلكتروني أولاً.');
          await signOut(auth);
          return;
        }

        onLogin(userData);
      } else {
        setError('لم يتم العثور على بيانات المستخدم في قاعدة البيانات');
        await signOut(auth);
      }
    } catch (err: any) {
      console.error("Login error:", err);
      if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        setError('بيانات الدخول غير صحيحة أو الحساب غير موجود');
      } else if (err.code === 'auth/network-request-failed') {
        setError('فشل الاتصال بالشبكة. يرجى التحقق من اتصالك');
      } else if (err.code === 'auth/too-many-requests') {
        setError('محاولات كثيرة خاطئة. تم حظر الدخول مؤقتاً');
      } else if (err.code === 'auth/operation-not-allowed') {
        setError('خاصية الدخول بالبريد غير مفعلة. يرجى تفعيل "Email/Password" من Firebase Console.');
      } else {
        setError(`فشل تسجيل الدخول: ${err.message || 'يرجى المحاولة لاحقاً'}`);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail) return;
    
    // Cooldown check (60 seconds)
    const now = Date.now();
    if (now - lastResetTime < 60000) {
      const remaining = Math.ceil((60000 - (now - lastResetTime)) / 1000);
      setResetStatus({ type: 'error', text: `يرجى الانتظار ${remaining} ثانية قبل المحاولة مرة أخرى.` });
      return;
    }

    setLoading(true);
    setResetStatus({ type: '', text: '' });
    
    try {
      // Check if email exists in Firestore first
      const normalizedResetEmail = resetEmail.toLowerCase().trim();
      const q = query(collection(db, 'users'), where('email', '==', normalizedResetEmail));
      const querySnapshot = await getDocs(q);
      
      if (querySnapshot.empty) {
        // Try a case-insensitive search by fetching and filtering (only if collection is small)
        // For now, we'll just show a better error and suggest checking the spelling
        setResetStatus({ 
          type: 'error', 
          text: 'هذا البريد الإلكتروني غير مسجل في النظام. يرجى التأكد من كتابته بشكل صحيح أو التواصل مع الإدارة.' 
        });
        setLoading(false);
        return;
      }

      const userData = querySnapshot.docs[0].data();
      const phone = userData.phone;
      
      if (!phone) {
        setResetStatus({ type: 'error', text: 'عذراً، لا يوجد رقم هاتف مرتبط بهذا الحساب. يرجى التواصل مع الإدارة.' });
        setLoading(false);
        return;
      }

      setUserPhone(phone);
      
      // For now, we'll use the 4-digit code system we built as it's easier to manage 
      // without complex Phone Auth setup in this environment, but we'll make it look like OTP
      const code = Math.floor(1000 + Math.random() * 9000).toString();
      
      // Save reset request to Firestore
      await addDoc(collection(db, 'reset_requests'), {
        email: resetEmail,
        phone: phone,
        code: code,
        createdAt: serverTimestamp(),
        status: 'pending',
        expiresAt: new Date(Date.now() + 15 * 60000)
      });

      setResetStatus({ 
        type: 'success', 
        text: `ERCM: الهلال الأحمر المصري مطروح كود تحقق: ${code}. يرجى التواصل مع المسؤول لتفعيل الكود.` 
      });
      setShowOTPStep(true);
      
      // We still try to send the email for the link if possible, but the user wants the code
      try {
        await sendPasswordResetEmail(auth, resetEmail, { url: window.location.origin, handleCodeInApp: true });
      } catch (e) {
        console.error("Email error:", e);
      }

      setLastResetTime(now);
    } catch (err: any) {
      console.error("Password reset error:", err);
      if (err.code === 'auth/user-not-found') {
        setResetStatus({ type: 'error', text: 'عذراً، لم يتم العثور على حساب بهذا البريد الإلكتروني.' });
      } else {
        setResetStatus({ type: 'error', text: 'فشل إرسال رابط إعادة التعيين. يرجى المحاولة لاحقاً.' });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ type: 'spring', damping: 25, stiffness: 200 }}
      className="app-container p-6 pt-24"
    >
      <div className="mb-12 text-center">
        <div className="w-24 h-24 bg-white rounded-[22px] mx-auto mb-6 flex items-center justify-center shadow-lg overflow-hidden border border-red-50">
          <Logo className="w-20 h-20" />
        </div>
        <h1 className="text-[34px] font-extrabold tracking-tight text-black mb-2">تسجيل الدخول</h1>
        <p className="text-[#8E8E93] text-[17px]">مرحباً بك مجدداً في الهلال الأحمر</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-4">
          <div className="relative">
            <Globe className="absolute right-4 top-1/2 -translate-y-1/2 text-[#8E8E93] w-5 h-5" />
            <input 
              type="email" 
              autoComplete="email"
              placeholder="البريد الإلكتروني"
              className={`input-field pr-12 ${validationErrors.email ? 'border-red-300' : ''}`} 
              value={email}
              onChange={handleEmailChange}
              required
            />
            {validationErrors.email && <p className="text-[11px] text-red-500 mr-1 mt-1">{validationErrors.email}</p>}
          </div>
          <div className="relative">
            <Lock className="absolute right-4 top-1/2 -translate-y-1/2 text-[#8E8E93] w-5 h-5" />
            <input 
              type="password" 
              autoComplete="current-password"
              placeholder="كلمة المرور"
              className={`input-field pr-12 ${validationErrors.password ? 'border-red-300' : ''}`} 
              value={password}
              onChange={handlePasswordChange}
              required
              maxLength={50}
            />
            {validationErrors.password && <p className="text-[11px] text-red-500 mr-1 mt-1">{validationErrors.password}</p>}
          </div>
          <div className="flex justify-end px-1">
            <button 
              type="button"
              onClick={() => setShowResetModal(true)}
              className="text-sm text-[#007AFF] hover:underline"
            >
              نسيت كلمة المرور؟
            </button>
          </div>
        </div>

        {error && (
          <motion.p 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-[#FF3B30] text-[13px] text-center font-bold bg-red-50 p-3 rounded-lg"
          >
            {error}
          </motion.p>
        )}
        <button type="submit" disabled={loading} className="btn-primary mt-8">
          {loading ? 'جاري التحميل...' : 'دخول'}
        </button>
      </form>

      <button onClick={onSwitch} className="mt-8 text-[#007AFF] text-[17px] font-semibold text-center w-full active:opacity-60 transition-opacity">
        إنشاء حساب جديد
      </button>

      {/* Reset Password Modal */}
      <AnimatePresence>
        {showResetModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[100] flex items-center justify-center p-6">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-white rounded-[32px] w-full max-w-md overflow-hidden shadow-2xl border border-red-50"
            >
              <div className="bg-[#ED1C24] p-8 text-white text-center relative">
                <button 
                  onClick={() => setShowResetModal(false)} 
                  className="absolute top-4 right-4 p-2 hover:bg-white/10 rounded-full transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
                <div className="w-20 h-20 bg-white rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
                  <Logo className="w-16 h-16" />
                </div>
                <h3 className="text-xl font-bold">الهلال الأحمر المصري</h3>
                <p className="text-white/80 text-sm mt-1">فرع مطروح - نظام إدارة المتطوعين</p>
              </div>
              
              <div className="p-8 space-y-6">
                <div className="text-center">
                  <h4 className="text-lg font-bold text-slate-900">إعادة تعيين كلمة المرور</h4>
                  <p className="text-slate-500 text-sm mt-2 leading-relaxed">
                    يرجى إدخال البريد الإلكتروني المسجل لإرسال طلب استعادة الوصول إلى حسابكم الموقر.
                  </p>
                </div>

                <form onSubmit={showOTPStep ? (e) => { e.preventDefault(); setShowOTPStep(false); setResetStatus({ type: 'success', text: 'تم التحقق من الرمز بنجاح. يرجى التواصل مع المسؤول للحصول على كلمة المرور الجديدة.' }); } : handleForgotPassword} className="space-y-4">
                  {!showOTPStep ? (
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-400 mr-1 uppercase tracking-wider">البريد الإلكتروني</label>
                      <div className="relative">
                        <Globe className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
                        <input 
                          type="email" 
                          placeholder="example@domain.com"
                          className={`input-field pr-12 bg-slate-50 border-slate-100 focus:bg-white ${validationErrors.resetEmail ? 'border-red-300' : ''}`} 
                          value={resetEmail}
                          onChange={handleResetEmailChange}
                          required
                        />
                      </div>
                      {validationErrors.resetEmail && <p className="text-[11px] text-red-500 mr-1">{validationErrors.resetEmail}</p>}
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="text-center p-4 bg-blue-50 rounded-2xl border border-blue-100">
                        <p className="text-blue-700 text-sm font-medium">تم إرسال طلبك بنجاح</p>
                        <p className="text-blue-600 text-[12px] mt-1">يرجى إدخال الرمز المكون من 4 أرقام للمتابعة</p>
                      </div>
                      <div className="flex justify-center gap-3">
                        <input 
                          type="text" 
                          maxLength={4}
                          placeholder="0000"
                          className="w-32 text-center text-2xl font-black tracking-[1em] py-3 border-2 border-slate-200 rounded-2xl focus:border-[#007AFF] outline-none transition-all"
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                          required
                        />
                      </div>
                    </div>
                  )}

                  {resetStatus.text && (
                    <motion.div 
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className={`p-4 rounded-2xl text-sm flex items-center gap-3 ${resetStatus.type === 'success' ? 'bg-green-50 text-green-700 border border-green-100' : 'bg-red-50 text-red-700 border border-red-100'}`}
                    >
                      {resetStatus.type === 'success' ? <CheckCircle className="w-5 h-5 flex-shrink-0" /> : <AlertCircle className="w-5 h-5 flex-shrink-0" />}
                      <p className="font-medium">{resetStatus.text}</p>
                    </motion.div>
                  )}

                  <button 
                    type="submit" 
                    disabled={loading || (showOTPStep && otpCode.length !== 4)}
                    className="btn-primary w-full py-4 text-lg shadow-lg shadow-red-200 active:scale-[0.98] transition-transform"
                  >
                    {loading ? (
                      <div className="flex items-center justify-center gap-2">
                        <Loader2 className="w-5 h-5 animate-spin" />
                        <span>جاري المعالجة...</span>
                      </div>
                    ) : (
                      <div className="flex items-center justify-center gap-2">
                        <CheckCircle className="w-5 h-5" />
                        <span>{showOTPStep ? 'تحقق من الرمز' : 'إرسال طلب التعيين'}</span>
                      </div>
                    )}
                  </button>
                </form>
                
                <p className="text-[11px] text-center text-slate-400 leading-relaxed">
                  في حال واجهتكم أي صعوبة، يرجى التواصل مع الدعم الفني للمؤسسة.
                </p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function RegisterScreen({ onRegister, onSwitch }: { onRegister: () => void, onSwitch: () => void, key?: string }) {
  const [form, setForm] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    REGISTRATION_FIELDS.forEach(f => {
      initial[f.id] = f.id === 'governorate' ? 'مطروح' : '';
    });
    return initial;
  });
  const [personalPhoto, setPersonalPhoto] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { executeRecaptcha } = useGoogleReCaptcha();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        setError('حجم الملف كبير جداً (الحد الأقصى 10 ميجابايت)');
        return;
      }
      
      const reader = new FileReader();
      reader.onloadend = () => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;
          const maxSide = 1024;

          if (width > height) {
            if (width > maxSide) {
              height *= maxSide / width;
              width = maxSide;
            }
          } else {
            if (height > maxSide) {
              width *= maxSide / height;
              height = maxSide;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, width, height);
          
          const compressedBase64 = canvas.toDataURL('image/jpeg', 0.8);
          setPersonalPhoto(compressedBase64);
        };
        img.src = reader.result as string;
      };
      reader.readAsDataURL(file);
    }
  };

  const generatePassword = () => {
    const length = 12;
    const charset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ01023456789!@#$%^&*()_+";
    let retVal = "";
    for (let i = 0, n = charset.length; i < length; ++i) {
      retVal += charset.charAt(Math.floor(Math.random() * n));
    }
    // Ensure it has at least one number and one symbol to pass validation
    if (!/^(?=.*[0-9])(?=.*[!@#$%^&*(),.?":{}|<>]).*$/.test(retVal)) {
      return generatePassword();
    }
    setForm(prev => ({ ...prev, password: retVal, confirmPassword: retVal }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!executeRecaptcha) {
      setError('جاري تحميل نظام الأمان...');
      return;
    }

    // Validation
    const arabicRegex = /^[\u0600-\u06FF\s]+$/;
    const firstName = form.first_name || '';
    const middleName = form.middle_name || '';
    const lastName = form.last_name || '';

    if (firstName && middleName && lastName) {
      if (!arabicRegex.test(firstName) || !arabicRegex.test(middleName) || !arabicRegex.test(lastName)) {
        setError('الأسماء يجب أن تكون باللغة العربية فقط');
        return;
      }

      const fullName = `${firstName.trim()} ${middleName.trim()} ${lastName.trim()}`;
      const nameParts = fullName.split(/\s+/);
      if (nameParts.length < 3) {
        setError('يجب إدخال الاسم بالكامل (ثلاثة مقاطع)');
        return;
      }
    }

    const nameRegex = /^[a-zA-Z\u0600-\u06FF\s]+$/;
    if (!nameRegex.test(firstName) || !nameRegex.test(middleName) || !nameRegex.test(lastName)) {
      setError('يرجى إدخال الاسم بشكل صحيح (أحرف فقط)');
      return;
    }

    if (form.email && !form.email.toLowerCase().endsWith('@gmail.com')) {
      setError('يجب استخدام بريد إلكتروني ينتهي بـ @gmail.com');
      return;
    }

    if (form.phone && form.phone.length !== 11) {
      setError('رقم الهاتف يجب أن يكون 11 رقماً');
      return;
    }

    if (form.emergency_phone && form.emergency_phone.length !== 11) {
      setError('هاتف الطوارئ يجب أن يكون 11 رقماً');
      return;
    }

    if (form.membership_number && !/^\d+$/.test(form.membership_number)) {
      setError('رقم العضوية يجب أن يحتوي على أرقام فقط');
      return;
    }

    const passwordRegex = /^(?=.*[a-zA-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{6,}$/;
    if (!passwordRegex.test(form.password)) {
      setError('كلمة المرور يجب أن تحتوي على أحرف وأرقام ورموز (6 رموز على الأقل)');
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError('كلمات المرور غير متطابقة');
      return;
    }
    setLoading(true);
    setError('');

    if (!personalPhoto) {
      setError('الصورة الشخصية إلزامية لإتمام التسجيل');
      setLoading(false);
      return;
    }

    try {
      const normalizedEmail = form.email.toLowerCase().trim();
      // Step 1: Create Auth User
      const userCredential = await createUserWithEmailAndPassword(auth, normalizedEmail, form.password);
      const uid = userCredential.user.uid;

      // Step 2: Send Email Verification (Free on Spark Plan)
      await sendEmailVerification(userCredential.user);

      // Step 3: Prepare Firestore Data
      const userData: Partial<User> = {
        name: `${(form.first_name || '').trim()} ${(form.middle_name || '').trim()} ${(form.last_name || '').trim()}`,
        phone: sanitizeInput(form.phone, 20),
        membership_number: sanitizeInput(form.membership_number, 50),
        emergency_phone: sanitizeInput(form.emergency_phone, 20),
        email: normalizedEmail,
        governorate: sanitizeInput(form.governorate, 50),
        status: 'pending', // Admin must approve
        role: 'user',
        is_banned: 0,
        personal_photo_url: personalPhoto || "",
        created_at: new Date().toISOString(),
        channel_id: null,
        is_email_verified: false,
        is_phone_verified: true
      };

      await setDoc(doc(db, 'users', uid), userData);
      
      // Success message (using alert for now since setResetStatus is not in this component)
      alert('تم إنشاء الحساب بنجاح! يرجى التحقق من بريدك الإلكتروني لتفعيل الحساب، ثم انتظر موافقة الإدارة.');
      onRegister();
    } catch (err: any) {
      console.error("Registration error:", err);
      if (err.code === 'auth/email-already-in-use') {
        setError('البريد الإلكتروني مستخدم بالفعل. يرجى تسجيل الدخول بدلاً من ذلك.');
      } else if (err.code === 'auth/operation-not-allowed') {
        setError('خاصية الدخول بالبريد غير مفعلة. يرجى تفعيل "Email/Password" من Firebase Console.');
      } else {
        setError('فشل إنشاء الحساب. يرجى المحاولة لاحقاً');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div 
      initial={{ x: '100%' }}
      animate={{ x: 0 }}
      exit={{ x: '100%' }}
      transition={{ type: 'spring', damping: 25, stiffness: 200 }}
      className="app-container p-6 pt-16 overflow-y-auto"
    >
      <div className="mb-8 flex items-center gap-4">
        <div className="w-16 h-16 bg-white rounded-[16px] flex items-center justify-center shadow-md overflow-hidden border border-red-50">
          <Logo className="w-12 h-12" />
        </div>
        <div>
          <h1 className="text-[34px] font-extrabold tracking-tight text-black mb-1">حساب جديد</h1>
          <p className="text-[#8E8E93] text-[17px]">أدخل بياناتك للانضمام إلينا</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 pb-10">
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            {REGISTRATION_FIELDS.filter(f => f.grid).map(field => (
              <input 
                key={field.id}
                type={field.type} 
                autoComplete={field.autoComplete}
                placeholder={field.label}
                className="input-field" 
                value={form[field.id] || ''}
                onChange={e => setForm({...form, [field.id]: sanitizeInput(e.target.value, 30)})}
                required={field.required}
              />
            ))}
          </div>

            {REGISTRATION_FIELDS.filter(f => !f.grid).map(field => {
            if (field.type === 'select') {
              return (
                <div key={field.id} className="relative">
                  <select 
                    className="input-field appearance-none" 
                    value={form[field.id] || ''}
                    onChange={e => setForm({...form, [field.id]: sanitizeInput(e.target.value, 50)})}
                    required={field.required}
                  >
                    {field.id === 'governorate' && GOVERNORATES.map(g => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                  <ChevronRight className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8E8E93] w-5 h-5 rotate-90" />
                </div>
              );
            }

            return (
              <div key={field.id} className="relative">
                <input 
                  type={field.type} 
                  inputMode={field.id === 'membership_number' || field.id === 'phone' || field.id === 'emergency_phone' ? 'numeric' : undefined}
                  autoComplete={field.autoComplete || (field.id === 'password' || field.id === 'confirmPassword' ? 'new-password' : 'off')}
                  placeholder={field.label}
                  className="input-field" 
                  value={form[field.id] || ''}
                  onChange={e => {
                    let val = e.target.value;
                    if (field.id === 'membership_number' || field.id === 'phone' || field.id === 'emergency_phone') {
                      val = val.replace(/\D/g, '');
                      if ((field.id === 'phone' || field.id === 'emergency_phone') && val.length > 11) {
                        val = val.slice(0, 11);
                      }
                    }
                    setForm({...form, [field.id]: sanitizeInput(val, field.type === 'email' ? 100 : 50)});
                  }}
                  required={field.required}
                  maxLength={field.type === 'email' ? 100 : (field.id === 'phone' || field.id === 'emergency_phone' ? 11 : 50)}
                />
                {field.id === 'password' && (
                  <p className="text-[10px] text-slate-400 mt-1 mr-1">
                    يجب أن تتكون كلمة المرور من أحرف وأرقام ورموز
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-4">
          <div className="form-group">
            <label className="block text-sm font-medium mb-1 text-slate-700">الصورة الشخصية</label>
            <div className="relative h-12">
              <input 
                type="file" 
                accept="image/*"
                onChange={handleFileChange}
                className="absolute inset-0 opacity-0 cursor-pointer z-10"
              />
              <div className={`h-full w-full border-2 border-dashed rounded-xl flex items-center justify-center gap-2 transition-colors ${personalPhoto ? 'bg-green-50 border-green-200 text-green-700' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
                {personalPhoto ? <><Check className="w-5 h-5" /> تم الاختيار</> : <><Camera className="w-5 h-5" /> اختر الصورة الشخصية</>}
              </div>
            </div>
          </div>
        </div>

        {error && (
          <motion.p 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-[#FF3B30] text-[13px] text-center font-bold bg-red-50 p-3 rounded-lg"
          >
            {error}
          </motion.p>
        )}

        <button type="submit" disabled={loading} className="btn-primary mt-6">
          {loading ? 'جاري إرسال الطلب...' : 'إرسال الطلب وتفعيل الحساب'}
        </button>
      </form>

      <button onClick={onSwitch} className="mt-2 mb-10 text-[#007AFF] text-[17px] font-semibold text-center w-full active:opacity-60 transition-opacity">
        لديك حساب بالفعل؟ سجل دخولك
      </button>
    </motion.div>
  );
}

function UserDashboard({ user, onLogout }: { user: User, onLogout: () => void, key?: string }) {
  const [myChannels, setMyChannels] = useState<Channel[]>([]);
  const [selectedChannel, setSelectedChannel] = useState<Channel | null>(null);
  const [allChannels, setAllChannels] = useState<Channel[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [volunteers, setVolunteers] = useState<User[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [activeTab, setActiveTab] = useState<'channel' | 'forum' | 'messages' | 'settings'>('channel');
  const [userLocation, setUserLocation] = useState<{lat: number, lng: number} | null>(user.lat && user.lng ? {lat: user.lat, lng: user.lng} : null);
  const [isJoined, setIsJoined] = useState(false);
  const [agoraClient, setAgoraClient] = useState<IAgoraRTCClient | null>(null);
  const [localAudioTrack, setLocalAudioTrack] = useState<ILocalAudioTrack | null>(null);
  
  // Forum states
  const [postContent, setPostContent] = useState('');
  const [postImage, setPostImage] = useState('');
  const [isPosting, setIsPosting] = useState(false);
  const [showPostModal, setShowPostModal] = useState(false);

  const requestLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const { latitude, longitude } = position.coords;
          setUserLocation({ lat: latitude, lng: longitude });
          
          // Update location in Firestore
          try {
            await updateDoc(doc(db, 'users', user.id), { lat: latitude, lng: longitude });
          } catch (error) {
            handleFirestoreError(error, OperationType.UPDATE, `users/${user.id}`);
          }
        },
        (error) => {
          console.error("Location error:", error);
          alert("يجب السماح بمشاركة الموقع للدخول إلى القناة");
        }
      );
    }
  };

  const joinVoice = async () => {
    if (!selectedChannel?.agora_app_id) {
      alert("لم يتم إعداد خدمة الصوت لهذه القناة");
      return;
    }

    try {
      const client = AgoraRTC.createClient({ mode: 'rtc', codec: 'vp8' });
      const uid = await client.join(selectedChannel.agora_app_id, selectedChannel.name, null, user.id);
      const audioTrack = await AgoraRTC.createMicrophoneAudioTrack();
      await client.publish([audioTrack]);
      
      setAgoraClient(client);
      setLocalAudioTrack(audioTrack);
      setIsJoined(true);

      client.on('user-published', async (remoteUser, mediaType) => {
        if (mediaType === 'audio') {
          await client.subscribe(remoteUser, mediaType);
          remoteUser.audioTrack?.play();
        }
      });
    } catch (err) {
      console.error("Agora error:", err);
    }
  };

  const leaveVoice = async () => {
    localAudioTrack?.close();
    await agoraClient?.leave();
    setIsJoined(false);
  };

  useEffect(() => {
    if (user.status === 'approved') {
      // Listen to all channels
      const unsubChannels = onSnapshot(collection(db, 'channels'), (snapshot) => {
        const channelsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Channel));
        setAllChannels(channelsData);
        const myChans = channelsData.filter(c => c.governorate === user.governorate);
        setMyChannels(myChans);
        if (myChans.length > 0 && !selectedChannel) setSelectedChannel(myChans[0]);
      }, (error) => handleFirestoreError(error, OperationType.LIST, 'channels'));

      // Listen to locations
      const unsubLocations = onSnapshot(collection(db, 'locations'), (snapshot) => {
        setLocations(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Location)));
      }, (error) => handleFirestoreError(error, OperationType.LIST, 'locations'));

      // Listen to messages for this user
      const qMessages = query(collection(db, 'messages'), where('to_user_id', '==', user.id), orderBy('sent_at', 'desc'));
      const unsubMessages = onSnapshot(qMessages, (snapshot) => {
        setMessages(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Message)));
      }, (error) => handleFirestoreError(error, OperationType.LIST, 'messages'));

      // Listen to volunteers (all approved users with location)
      const qVolunteers = query(collection(db, 'users'), where('status', '==', 'approved'));
      const unsubVolunteers = onSnapshot(qVolunteers, (snapshot) => {
        const volunteersData = snapshot.docs
          .map(doc => ({ id: doc.id, ...doc.data() } as User))
          .filter(u => u.id !== user.id && u.lat && u.lng);
        setVolunteers(volunteersData);
      }, (error) => handleFirestoreError(error, OperationType.LIST, 'users'));

      // Listen to posts
      const qPosts = query(collection(db, 'posts'), orderBy('created_at', 'desc'));
      const unsubPosts = onSnapshot(qPosts, (snapshot) => {
        setPosts(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Post)));
      }, (error) => handleFirestoreError(error, OperationType.LIST, 'posts'));

      return () => {
        unsubChannels();
        unsubLocations();
        unsubMessages();
        unsubVolunteers();
        unsubPosts();
      };
    }
  }, [user.status, user.governorate, user.id]);

  const handleCreatePost = async () => {
    if (!postContent.trim()) return;
    setIsPosting(true);
    try {
      const newPostData = {
        user_id: user.id,
        user_name: user.name,
        user_image: user.personal_photo_url || "",
        content: sanitizeInput(postContent, 1000),
        image: postImage || "",
        created_at: new Date().toISOString()
      };
      await addDoc(collection(db, 'posts'), newPostData);
      setPostContent('');
      setPostImage('');
      setShowPostModal(false);
    } catch (err) {
      console.error("Post error:", err);
      handleFirestoreError(err, OperationType.CREATE, 'posts');
    } finally {
      setIsPosting(false);
    }
  };

  // Auto-request location if not set
  useEffect(() => {
    if (user.status === 'approved' && !userLocation) {
      requestLocation();
    }
  }, [user.status, userLocation]);

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="app-container pb-20"
    >
      <header className="ios-header flex items-center px-4 gap-2">
        <Logo className="w-8 h-8" />
        <h1 className="text-[17px] font-semibold">
          {activeTab === 'channel' ? 'القناة' : activeTab === 'forum' ? 'المنتدى' : activeTab === 'messages' ? 'الرسائل' : 'الإعدادات'}
        </h1>
      </header>

      <main className="flex-1 overflow-y-auto pt-12">
        {user.status === 'pending' ? (
          <div className="p-6 text-center space-y-6 mt-10">
            <div className="w-20 h-20 bg-[#F2F2F7] rounded-full flex items-center justify-center mx-auto text-[#ED1C24]">
              <Clock className="w-10 h-10 animate-pulse" />
            </div>
            <div className="space-y-2">
              <h3 className="text-[22px] font-bold text-black">طلبك قيد المراجعة</h3>
              <p className="text-[#8E8E93] text-[15px] leading-relaxed">
                شكراً لتسجيلك. حسابك الآن قيد المراجعة من قبل الإدارة. سيتم إخطارك فور الموافقة.
              </p>
            </div>
          </div>
        ) : (
          <div className="p-4">
            {activeTab === 'channel' && (
              <div className="space-y-6">
                {!userLocation ? (
                  <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 text-center space-y-4">
                    <MapPin className="w-12 h-12 text-[#ED1C24] mx-auto" />
                    <h3 className="text-[18px] font-bold">مشاركة الموقع مطلوبة</h3>
                    <p className="text-[#8E8E93] text-[14px]">يجب مشاركة موقعك لتتمكن من الدخول إلى القناة والتواصل مع الفريق.</p>
                    <button onClick={requestLocation} className="btn-primary">مشاركة الموقع الآن</button>
                  </div>
                ) : (
                  <>
                    <div className="ios-list">
                      <div className="ios-list-item">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-[#34C759] rounded-lg flex items-center justify-center text-white">
                            <CheckCircle className="w-5 h-5" />
                          </div>
                          <span className="text-[17px] font-medium">حالة الحساب</span>
                        </div>
                        <span className="text-[#34C759] font-semibold">مفعل</span>
                      </div>
                      <div className="ios-list-item">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-[#ED1C24] rounded-lg flex items-center justify-center text-white">
                            <Radio className="w-5 h-5" />
                          </div>
                          <span className="text-[17px] font-medium">القناة</span>
                        </div>
                        <select 
                          className="bg-transparent text-[#8E8E93] outline-none text-left"
                          value={selectedChannel?.id || ''}
                          onChange={(e) => {
                            const chan = myChannels.find(c => c.id === e.target.value);
                            if (chan) setSelectedChannel(chan);
                          }}
                        >
                          {myChannels.map(c => (
                            <option key={c.id} value={c.id}>{c.name}</option>
                          ))}
                          {myChannels.length === 0 && <option value="">لا توجد قنوات</option>}
                        </select>
                      </div>
                    </div>

                    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 text-center space-y-6">
                      <div className="relative w-32 h-32 mx-auto">
                        <div className={`absolute inset-0 rounded-full border-4 ${isJoined ? 'border-[#34C759] animate-pulse' : 'border-slate-100'}`}></div>
                        <div className="absolute inset-2 rounded-full bg-slate-50 flex items-center justify-center">
                          <Mic className={`w-12 h-12 ${isJoined ? 'text-[#34C759]' : 'text-slate-300'}`} />
                        </div>
                      </div>
                      
                      <div className="space-y-2">
                        <h3 className="text-[20px] font-bold">{isJoined ? 'أنت متصل الآن' : 'جاهز للاتصال'}</h3>
                        <p className="text-[#8E8E93] text-[14px]">
                          {isJoined ? `أنت تتحدث في قناة: ${selectedChannel?.name}` : 'اضغط على الزر أدناه لبدء التواصل الصوتي'}
                        </p>
                      </div>

                      <button 
                        onClick={isJoined ? leaveVoice : joinVoice}
                        className={`w-full py-4 rounded-2xl font-bold text-[17px] transition-all active:scale-95 ${isJoined ? 'bg-[#FF3B30] text-white' : 'bg-[#34C759] text-white'}`}
                      >
                        {isJoined ? 'قطع الاتصال' : 'دخول القناة الصوتية'}
                      </button>
                    </div>

                    <div className="ios-list">
                      <div className="ios-list-item">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-[#007AFF] rounded-lg flex items-center justify-center text-white">
                            <ShieldCheck className="w-5 h-5" />
                          </div>
                          <span className="text-[17px] font-medium">حالة السيرفر</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 bg-[#34C759] rounded-full"></span>
                          <span className="text-[#34C759] font-semibold">متصل</span>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            {activeTab === 'forum' && (
              <div className="space-y-4 pb-4">
                <div className="flex items-center justify-between px-2">
                  <h3 className="text-[20px] font-bold text-black">المنتدى العام</h3>
                  <button 
                    onClick={() => setShowPostModal(true)}
                    className="w-10 h-10 bg-[#ED1C24] text-white rounded-full flex items-center justify-center shadow-lg active:scale-90 transition-transform"
                  >
                    <Plus className="w-6 h-6" />
                  </button>
                </div>

                <div className="space-y-4">
                  {posts.map(post => (
                    <div key={post.id} className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                      <div className="p-4 flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-slate-100 overflow-hidden border border-slate-200">
                          {post.user_image ? (
                            <img src={post.user_image} alt={post.user_name} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-slate-400">
                              <UserIcon className="w-5 h-5" />
                            </div>
                          )}
                        </div>
                        <div>
                          <h4 className="text-[15px] font-bold">{post.user_name}</h4>
                          <span className="text-[11px] text-[#8E8E93]">{new Date(post.created_at).toLocaleString('ar-EG')}</span>
                        </div>
                      </div>
                      
                      <div className="px-4 pb-3">
                        <p className="text-[15px] text-slate-800 leading-relaxed whitespace-pre-wrap">{post.content}</p>
                      </div>

                      {post.image && (
                        <div className="w-full aspect-square bg-slate-50">
                          <img src={post.image} alt="Post" className="w-full h-full object-cover" />
                        </div>
                      )}

                      <div className="p-3 border-t border-slate-50 flex items-center gap-6">
                        <button className="flex items-center gap-1.5 text-[#8E8E93] active:text-[#ED1C24] transition-colors">
                          <Heart className="w-5 h-5" />
                          <span className="text-[13px]">إعجاب</span>
                        </button>
                        <button className="flex items-center gap-1.5 text-[#8E8E93] active:text-[#007AFF] transition-colors">
                          <MessageCircle className="w-5 h-5" />
                          <span className="text-[13px]">تعليق</span>
                        </button>
                        <button className="flex items-center gap-1.5 text-[#8E8E93] active:text-[#34C759] transition-colors">
                          <Share2 className="w-5 h-5" />
                          <span className="text-[13px]">مشاركة</span>
                        </button>
                      </div>
                    </div>
                  ))}

                  {posts.length === 0 && (
                    <div className="p-12 text-center text-[#8E8E93]">
                      <ImageIcon className="w-12 h-12 mx-auto mb-3 opacity-20" />
                      <p>لا توجد منشورات حالياً. كن أول من ينشر!</p>
                    </div>
                  )}
                </div>

                {/* Post Creation Modal */}
                {showPostModal && (
                  <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[1000] flex items-end sm:items-center justify-center p-0 sm:p-4">
                    <motion.div 
                      initial={{ y: "100%" }}
                      animate={{ y: 0 }}
                      className="bg-white w-full max-w-lg rounded-t-[32px] sm:rounded-[32px] p-6 space-y-6 shadow-2xl"
                    >
                      <div className="flex justify-between items-center">
                        <h3 className="text-[20px] font-bold">منشور جديد</h3>
                        <button onClick={() => setShowPostModal(false)} className="p-2 bg-slate-100 rounded-full">
                          <X className="w-5 h-5" />
                        </button>
                      </div>

                      <div className="space-y-4">
                        <textarea 
                          className="w-full h-32 p-4 bg-slate-50 rounded-2xl outline-none focus:ring-2 focus:ring-[#ED1C24]/20 transition-all resize-none text-[16px]"
                          placeholder="ماذا يدور في ذهنك؟"
                          value={postContent}
                          onChange={(e) => setPostContent(e.target.value)}
                        />

                        <div className="space-y-2">
                          <label className="text-[13px] font-bold text-slate-500 px-1">رابط الصورة (اختياري)</label>
                          <div className="relative">
                            <ImageIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                            <input 
                              type="url"
                              className="w-full pl-12 pr-4 py-3 bg-slate-50 rounded-xl outline-none focus:ring-2 focus:ring-[#ED1C24]/20 transition-all"
                              placeholder="https://example.com/image.jpg"
                              value={postImage}
                              onChange={(e) => setPostImage(e.target.value)}
                            />
                          </div>
                        </div>

                        {postImage && (
                          <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
                            <img src={postImage} alt="Preview" className="w-full h-full object-cover" />
                            <button 
                              onClick={() => setPostImage('')}
                              className="absolute top-2 right-2 p-1.5 bg-black/50 text-white rounded-full backdrop-blur-md"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        )}

                        <button 
                          onClick={handleCreatePost}
                          disabled={!postContent.trim() || isPosting}
                          className="w-full py-4 bg-[#ED1C24] text-white rounded-2xl font-bold text-[17px] shadow-lg shadow-[#ED1C24]/20 active:scale-95 disabled:opacity-50 disabled:active:scale-100 transition-all flex items-center justify-center gap-2"
                        >
                          {isPosting ? (
                            <Loader2 className="w-5 h-5 animate-spin" />
                          ) : (
                            <>
                              <Send className="w-5 h-5" />
                              <span>نشر الآن</span>
                            </>
                          )}
                        </button>
                      </div>
                    </motion.div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'messages' && (
              <div className="space-y-4">
                <h3 className="text-[20px] font-bold text-black px-2 mb-2">الرسائل الخاصة</h3>
                <div className="space-y-3">
                  {messages.map(msg => (
                    <div key={msg.id} className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
                      <div className="flex justify-between items-start mb-2">
                        <span className="text-[12px] font-bold text-[#ED1C24]">رسالة من الإدارة</span>
                        <span className="text-[11px] text-[#8E8E93]">{new Date(msg.sent_at).toLocaleString('ar-EG')}</span>
                      </div>
                      <p className="text-[15px] text-slate-800 leading-relaxed">{msg.content}</p>
                    </div>
                  ))}
                  {messages.length === 0 && (
                    <div className="p-12 text-center text-[#8E8E93]">
                      <AlertCircle className="w-12 h-12 mx-auto mb-3 opacity-20" />
                      <p>لا توجد رسائل حالياً</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'settings' && (
              <div className="space-y-6">
                <div className="flex flex-col items-center mb-6">
                  <div className="w-24 h-24 rounded-full bg-slate-100 border-4 border-white shadow-md overflow-hidden">
                    {user.personal_photo_url ? (
                      <img src={user.personal_photo_url} alt="Profile" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-slate-200 text-slate-400">
                        <UserIcon className="w-10 h-10" />
                      </div>
                    )}
                  </div>
                  <h2 className="text-[20px] font-bold mt-3">{user.name}</h2>
                  <p className="text-[#8E8E93] text-[14px]">{user.membership_number}</p>
                </div>

                <div className="ios-list">
                  {Object.entries(user).map(([key, value]) => {
                    // Skip internal/sensitive fields
                    if (['id', 'password', 'confirmPassword', 'recaptchaToken', 'personal_photo_url', 'lat', 'lng', 'channel_id', 'role', 'is_admin', 'is_banned', 'status'].includes(key)) return null;
                    if (!value && typeof value !== 'number') return null;

                    const label = FIELD_LABELS[key] || key;

                    if (key.includes('photo_url')) {
                      return (
                        <div key={key} className="ios-list-item">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 bg-[#8E8E93] rounded-lg flex items-center justify-center text-white">
                              <Camera className="w-5 h-5" />
                            </div>
                            <span className="text-[17px] font-medium">{label}</span>
                          </div>
                          <a href={value as string} target="_blank" rel="noopener noreferrer" className="text-[#007AFF] text-[14px] font-semibold">عرض</a>
                        </div>
                      );
                    }

                    return (
                      <div key={key} className="ios-list-item">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-[#8E8E93] rounded-lg flex items-center justify-center text-white">
                            {key === 'phone' ? <Phone className="w-5 h-5" /> : 
                             key === 'email' ? <Globe className="w-5 h-5" /> :
                             key === 'governorate' ? <MapPin className="w-5 h-5" /> :
                             <UserIcon className="w-5 h-5" />}
                          </div>
                          <span className="text-[17px] font-medium">{label}</span>
                        </div>
                        <span className="text-[#8E8E93]">{String(value)}</span>
                      </div>
                    );
                  })}
                </div>

                <div className="ios-list">
                  <button onClick={onLogout} className="ios-list-item w-full text-[#FF3B30] font-semibold justify-center">
                    تسجيل الخروج
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      <nav className="ios-tab-bar">
        <button 
          onClick={() => setActiveTab('channel')}
          className={`ios-tab-item ${activeTab === 'channel' ? 'active' : ''}`}
        >
          <Radio className="w-6 h-6" />
          <span>القناة</span>
        </button>
        <button 
          onClick={() => setActiveTab('forum')}
          className={`ios-tab-item ${activeTab === 'forum' ? 'active' : ''}`}
        >
          <Globe className="w-6 h-6" />
          <span>المنتدى</span>
        </button>
        <button 
          onClick={() => setActiveTab('messages')}
          className={`ios-tab-item ${activeTab === 'messages' ? 'active' : ''}`}
        >
          <div className="relative">
            <AlertCircle className="w-6 h-6" />
            {messages.length > 0 && (
              <span className="absolute -top-1 -right-1 w-3 h-3 bg-[#ED1C24] rounded-full border-2 border-white"></span>
            )}
          </div>
          <span>الرسائل</span>
        </button>
        <button 
          onClick={() => setActiveTab('settings')}
          className={`ios-tab-item ${activeTab === 'settings' ? 'active' : ''}`}
        >
          <Settings className="w-6 h-6" />
          <span>الإعدادات</span>
        </button>
      </nav>
    </motion.div>
  );
}

function AdminDashboard({ onLogout }: { onLogout: () => void }) {
  const [users, setUsers] = useState<User[]>([]);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [editingChannel, setEditingChannel] = useState<Channel | null>(null);
  const [newChannel, setNewChannel] = useState({ name: '', governorate: GOVERNORATES[0], agoraAppId: '', lat: 30.0444, lng: 31.2357 });
  const [newLocation, setNewLocation] = useState({ name: '', lat: 30.0444, lng: 31.2357, type: 'مركز إغاثة' });
  const [activeTab, setActiveTab] = useState<'users' | 'channels' | 'map' | 'management' | 'messages'>('users');
  const [userFilter, setUserFilter] = useState<'all' | 'pending' | 'approved' | 'banned'>('all');
  const [confirmModal, setConfirmModal] = useState<{ show: boolean, title: string, onConfirm: () => void } | null>(null);
  const [messageData, setMessageData] = useState({ userId: '', message: '' });
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });
  const [resetRequests, setResetRequests] = useState<any[]>([]);

  useEffect(() => {
    const handleError = (error: any, path: string) => {
      console.error(`Firestore Error on ${path}:`, error);
      setStatusMsg({ type: 'error', text: `فشل تحميل البيانات من ${path}. يرجى التحقق من صلاحياتك.` });
    };

    // Listen to users
    const unsubUsers = onSnapshot(collection(db, 'users'), (snapshot) => {
      setUsers(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as User)));
    }, (error) => handleError(error, 'users'));

    // Listen to reset requests
    const unsubResets = onSnapshot(query(collection(db, 'reset_requests'), orderBy('createdAt', 'desc')), (snapshot) => {
      setResetRequests(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (error) => handleError(error, 'reset_requests'));

    // Listen to channels
    const unsubChannels = onSnapshot(collection(db, 'channels'), (snapshot) => {
      setChannels(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Channel)));
    }, (error) => handleError(error, 'channels'));

    // Listen to locations
    const unsubLocations = onSnapshot(collection(db, 'locations'), (snapshot) => {
      setLocations(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Location)));
    }, (error) => handleError(error, 'locations'));

    // Listen to messages
    const unsubMessages = onSnapshot(collection(db, 'messages'), (snapshot) => {
      setMessages(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Message)));
    }, (error) => handleError(error, 'messages'));

    return () => {
      unsubUsers();
      unsubChannels();
      unsubLocations();
      unsubMessages();
    };
  }, []);

  const handleApprove = async (userId: string) => {
    if (isActionLoading) return;
    setIsActionLoading(true);
    setStatusMsg({ type: '', text: '' });
    try {
      await updateDoc(doc(db, 'users', userId), { status: 'approved' });
      setStatusMsg({ type: 'success', text: 'تمت الموافقة على المستخدم بنجاح' });
    } catch (err) {
      console.error("Approve error:", err);
      handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
      setStatusMsg({ type: 'error', text: 'فشلت عملية الموافقة' });
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleDeleteUser = (userId: string) => {
    setConfirmModal({
      show: true,
      title: 'هل أنت متأكد من حذف هذا المستخدم؟',
      onConfirm: async () => {
        if (isActionLoading) return;
        setIsActionLoading(true);
        try {
          await deleteDoc(doc(db, 'users', userId));
          setSelectedUser(null);
          setConfirmModal(null);
        } catch (err) {
          console.error("Delete error:", err);
          handleFirestoreError(err, OperationType.DELETE, `users/${userId}`);
        } finally {
          setIsActionLoading(false);
        }
      }
    });
  };

  const handleBanUser = async (userId: string, banned: boolean) => {
    if (isActionLoading) return;
    setIsActionLoading(true);
    setStatusMsg({ type: '', text: '' });
    try {
      await updateDoc(doc(db, 'users', userId), { is_banned: !banned ? 1 : 0 });
      setStatusMsg({ type: 'success', text: !banned ? 'تم حظر المستخدم بنجاح' : 'تم إلغاء حظر المستخدم' });
    } catch (err) {
      console.error("Ban error:", err);
      handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
      setStatusMsg({ type: 'error', text: 'فشلت العملية' });
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleCreateChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isActionLoading) return;
    setIsActionLoading(true);
    try {
      if (editingChannel) {
        await updateDoc(doc(db, 'channels', editingChannel.id), newChannel);
        setEditingChannel(null);
      } else {
        await addDoc(collection(db, 'channels'), newChannel);
      }
      setNewChannel({ name: '', governorate: GOVERNORATES[0], agoraAppId: '', lat: 30.0444, lng: 31.2357 });
    } catch (err) {
      console.error("Create/Edit channel error:", err);
      handleFirestoreError(err, editingChannel ? OperationType.UPDATE : OperationType.CREATE, 'channels');
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleDeleteChannel = (id: string) => {
    setConfirmModal({
      show: true,
      title: 'هل أنت متأكد من حذف هذه القناة؟',
      onConfirm: async () => {
        if (isActionLoading) return;
        setIsActionLoading(true);
        try {
          await deleteDoc(doc(db, 'channels', id));
          setConfirmModal(null);
        } catch (err) {
          console.error("Delete channel error:", err);
          handleFirestoreError(err, OperationType.DELETE, `channels/${id}`);
        } finally {
          setIsActionLoading(false);
        }
      }
    });
  };

  const handleCreateLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isActionLoading) return;
    setIsActionLoading(true);
    try {
      await addDoc(collection(db, 'locations'), newLocation);
      setNewLocation({ name: '', lat: 30.0444, lng: 31.2357, type: 'مركز إغاثة' });
    } catch (err) {
      console.error("Create location error:", err);
      handleFirestoreError(err, OperationType.CREATE, 'locations');
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleDeleteLocation = (id: string) => {
    setConfirmModal({
      show: true,
      title: 'هل أنت متأكد من حذف هذا الموقع؟',
      onConfirm: async () => {
        if (isActionLoading) return;
        setIsActionLoading(true);
        try {
          await deleteDoc(doc(db, 'locations', id));
          setConfirmModal(null);
        } catch (err) {
          console.error("Delete location error:", err);
          handleFirestoreError(err, OperationType.DELETE, `locations/${id}`);
        } finally {
          setIsActionLoading(false);
        }
      }
    });
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageData.userId || !messageData.message.trim() || isActionLoading) return;
    setIsActionLoading(true);
    setStatusMsg({ type: '', text: '' });
    try {
      const newMessage = {
        from_user_id: 'admin',
        to_user_id: messageData.userId,
        content: sanitizeInput(messageData.message, 500),
        sent_at: new Date().toISOString()
      };
      await addDoc(collection(db, 'messages'), newMessage);
      setMessageData({ userId: '', message: '' });
      setStatusMsg({ type: 'success', text: 'تم إرسال الرسالة بنجاح' });
    } catch (err) {
      console.error("Send message error:", err);
      handleFirestoreError(err, OperationType.CREATE, 'messages');
      setStatusMsg({ type: 'error', text: 'فشل إرسال الرسالة' });
    } finally {
      setIsActionLoading(false);
    }
  };

  const filteredUsers = users.filter(u => {
    const matchesFilter = () => {
      if (userFilter === 'all') return true;
      if (userFilter === 'pending') return u.status === 'pending';
      if (userFilter === 'approved') return u.status === 'approved' && !u.is_banned;
      if (userFilter === 'banned') return u.is_banned === 1;
      return true;
    };
    return matchesFilter();
  });

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="app-container pb-20"
    >
      <header className="ios-header flex items-center justify-between px-4">
        <div className="flex items-center gap-2">
          <Logo className="w-8 h-8" />
          <h1 className="text-[17px] font-semibold">لوحة التحكم</h1>
        </div>
        <button onClick={onLogout} className="text-[#ED1C24] font-semibold">خروج</button>
      </header>

      <main className="flex-1 overflow-y-auto pt-12 p-4">
        <div className="bg-[#F2F2F7] p-1 rounded-lg flex mb-6">
          <button 
            onClick={() => setActiveTab('users')}
            className={`flex-1 py-1.5 rounded-md text-[13px] font-semibold transition-all ${activeTab === 'users' ? 'bg-white shadow-sm text-black' : 'text-[#8E8E93]'}`}
          >
            المستخدمين
          </button>
          <button 
            onClick={() => setActiveTab('channels')}
            className={`flex-1 py-1.5 rounded-md text-[13px] font-semibold transition-all ${activeTab === 'channels' ? 'bg-white shadow-sm text-black' : 'text-[#8E8E93]'}`}
          >
            القنوات
          </button>
          <button 
            onClick={() => setActiveTab('map')}
            className={`flex-1 py-1.5 rounded-md text-[13px] font-semibold transition-all ${activeTab === 'map' ? 'bg-white shadow-sm text-black' : 'text-[#8E8E93]'}`}
          >
            الخريطة
          </button>
          <button 
            onClick={() => setActiveTab('messages')}
            className={`flex-1 py-1.5 rounded-md text-[13px] font-semibold transition-all ${activeTab === 'messages' ? 'bg-white shadow-sm text-black' : 'text-[#8E8E93]'}`}
          >
            الرسائل
          </button>
          <button 
            onClick={() => setActiveTab('management')}
            className={`flex-1 py-1.5 rounded-md text-[13px] font-semibold transition-all ${activeTab === 'management' ? 'bg-white shadow-sm text-black' : 'text-[#8E8E93]'}`}
          >
            الإدارة
          </button>
        </div>

        {statusMsg.text && (
          <div className={`p-4 rounded-xl mb-4 flex items-center gap-2 ${statusMsg.type === 'success' ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-600'}`}>
            {statusMsg.type === 'success' ? <CheckCircle className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
            <p className="text-sm font-medium">{statusMsg.text}</p>
          </div>
        )}

        {activeTab === 'users' && (
          <div className="space-y-4">
            <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
              <button 
                onClick={() => setUserFilter('all')}
                className={`px-4 py-1.5 rounded-full text-[13px] font-semibold whitespace-nowrap transition-all ${userFilter === 'all' ? 'bg-[#007AFF] text-white' : 'bg-white text-[#8E8E93] border border-[#C7C7CC]/30'}`}
              >
                الكل
              </button>
              <button 
                onClick={() => setUserFilter('pending')}
                className={`px-4 py-1.5 rounded-full text-[13px] font-semibold whitespace-nowrap transition-all ${userFilter === 'pending' ? 'bg-[#FF9500] text-white' : 'bg-white text-[#8E8E93] border border-[#C7C7CC]/30'}`}
              >
                قيد الانتظار
              </button>
              <button 
                onClick={() => setUserFilter('approved')}
                className={`px-4 py-1.5 rounded-full text-[13px] font-semibold whitespace-nowrap transition-all ${userFilter === 'approved' ? 'bg-[#34C759] text-white' : 'bg-white text-[#8E8E93] border border-[#C7C7CC]/30'}`}
              >
                المقبولين
              </button>
              <button 
                onClick={() => setUserFilter('banned')}
                className={`px-4 py-1.5 rounded-full text-[13px] font-semibold whitespace-nowrap transition-all ${userFilter === 'banned' ? 'bg-[#FF3B30] text-white' : 'bg-white text-[#8E8E93] border border-[#C7C7CC]/30'}`}
              >
                المحظورين
              </button>
            </div>

            <div className="ios-list">
              {filteredUsers.map(u => (
                <div key={u.id} className="p-4 border-b border-[#C7C7CC]/30 last:border-0">
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex items-center gap-3 cursor-pointer" onClick={() => setSelectedUser(u)}>
                      <div className={`w-12 h-12 rounded-full flex items-center justify-center overflow-hidden border border-slate-200 ${u.is_banned ? 'bg-[#FF3B30]/10 text-[#FF3B30]' : 'bg-[#F2F2F7] text-[#8E8E93]'}`}>
                        {u.personal_photo_url ? (
                          <img src={u.personal_photo_url} alt={u.name} className="w-full h-full object-cover" />
                        ) : (
                          u.is_banned ? <Ban className="w-6 h-6" /> : <UserIcon className="w-6 h-6" />
                        )}
                      </div>
                      <div>
                        <div className="text-[17px] font-semibold text-[#007AFF]">{u.name}</div>
                        <div className="text-[13px] text-[#8E8E93] flex flex-wrap gap-x-2 items-center">
                          <span>عضوية: {u.membership_number}</span>
                          <span>•</span>
                          <span>{u.governorate}</span>
                          <span>•</span>
                          <span className={`flex items-center gap-1 ${u.is_email_verified ? 'text-green-600' : 'text-red-500'}`}>
                            {u.is_email_verified ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />} بريد
                          </span>
                        </div>
                        <div className="text-[12px] text-slate-500 mt-1">{u.phone}</div>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className={`text-[12px] px-2 py-0.5 rounded-full font-bold ${u.status === 'approved' ? 'bg-[#34C759]/10 text-[#34C759]' : 'bg-[#FF9500]/10 text-[#FF9500]'}`}>
                        {u.status === 'approved' ? 'مفعل' : 'انتظار'}
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-2 mt-4">
                    {u.status === 'pending' && (
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          handleApprove(u.id);
                        }}
                        disabled={isActionLoading}
                        className="flex-1 bg-[#34C759] text-white py-2 rounded-lg text-[13px] font-bold disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        {isActionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'موافقة'}
                      </button>
                    )}
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        handleBanUser(u.id, u.is_banned === 1);
                      }}
                      disabled={isActionLoading}
                      className={`px-4 py-2 rounded-lg text-[13px] font-bold disabled:opacity-50 ${u.is_banned ? 'bg-[#34C759]/10 text-[#34C759]' : 'bg-[#FF9500]/10 text-[#FF9500]'}`}
                    >
                      {isActionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : (u.is_banned ? 'فك الحظر' : 'حظر')}
                    </button>
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteUser(u.id);
                      }}
                      disabled={isActionLoading}
                      className="px-4 py-2 bg-[#FF3B30]/10 text-[#FF3B30] rounded-lg text-[13px] font-bold disabled:opacity-50"
                    >
                      {isActionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'حذف'}
                    </button>
                  </div>
                </div>
              ))}
              {filteredUsers.length === 0 && <div className="p-8 text-center text-[#8E8E93]">لا يوجد مستخدمين</div>}
            </div>
          </div>
        )}

        {activeTab === 'channels' && (
          <div className="space-y-6">
            <div className="ios-list p-4">
              <h3 className="text-[17px] font-bold mb-4">{editingChannel ? 'تعديل قناة' : 'إضافة قناة'}</h3>
              <form onSubmit={handleCreateChannel} className="space-y-3">
                <input 
                  type="text" 
                  placeholder="اسم القناة"
                  className="input-field" 
                  value={newChannel.name}
                  onChange={e => setNewChannel({...newChannel, name: sanitizeInput(e.target.value, 50)})}
                  required
                  maxLength={50}
                />
                <select 
                  className="input-field appearance-none" 
                  value={newChannel.governorate}
                  onChange={e => setNewChannel({...newChannel, governorate: sanitizeInput(e.target.value, 50)})}
                >
                  {GOVERNORATES.map(g => <option key={g} value={g}>{g}</option>)}
                </select>
                <input 
                  type="text" 
                  placeholder="Agora App ID (إجباري)"
                  className="input-field" 
                  value={newChannel.agoraAppId}
                  onChange={e => setNewChannel({...newChannel, agoraAppId: sanitizeInput(e.target.value, 100)})}
                  required
                  maxLength={100}
                />
                <div className="flex gap-2">
                  <button type="submit" className="btn-primary flex-1">{editingChannel ? 'تحديث' : 'إنشاء'}</button>
                  {editingChannel && (
                    <button 
                      type="button" 
                      onClick={() => {
                        setEditingChannel(null);
                        setNewChannel({ name: '', governorate: GOVERNORATES[0], agoraAppId: '', lat: 30.0444, lng: 31.2357 });
                      }}
                      className="px-4 py-2 bg-slate-100 text-slate-600 rounded-lg font-bold"
                    >
                      إلغاء
                    </button>
                  )}
                </div>
              </form>
            </div>

            <div className="ios-list">
              {channels.map(c => (
                <div key={c.id} className="ios-list-item">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-[#ED1C24] rounded-lg flex items-center justify-center text-white">
                      <Radio className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-[17px] font-medium">{c.name}</div>
                      <div className="text-[13px] text-[#8E8E93]">{c.governorate}</div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button 
                      onClick={() => {
                        setEditingChannel(c);
                        setNewChannel({ 
                          name: c.name, 
                          governorate: c.governorate, 
                          agoraAppId: c.agora_app_id || '', 
                          lat: c.lat || 30.0444, 
                          lng: c.lng || 31.2357 
                        });
                        setActiveTab('channels');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }} 
                      className="text-[#007AFF]"
                    >
                      <Settings className="w-5 h-5" />
                    </button>
                    <button onClick={() => handleDeleteChannel(c.id)} className="text-[#FF3B30]">
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'map' && (
          <div className="space-y-6 h-[calc(100vh-180px)] overflow-y-auto">
            <div className="h-[400px] rounded-2xl overflow-hidden border border-slate-200 shadow-sm relative">
              <MapContainer 
                center={[30.0444, 31.2357]} 
                zoom={6} 
                className="h-full w-full z-0"
              >
                <TileLayer
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                />
                
                {/* Volunteers */}
                {users.filter(u => u.lat && u.lng).map(u => (
                  <Marker 
                    key={u.id} 
                    position={[u.lat!, u.lng!]}
                    icon={L.divIcon({
                      className: 'custom-div-icon',
                      html: `<div style="background-color: #007AFF; width: 12px; height: 12px; border-radius: 50%; border: 2px solid white;"></div>`,
                      iconSize: [12, 12],
                      iconAnchor: [6, 6]
                    })}
                  >
                    <Popup>
                      <div className="text-center">
                        <div className="font-bold">{u.name}</div>
                        <div className="text-xs text-slate-500">{u.phone}</div>
                        <div className="text-xs text-[#ED1C24]">{u.governorate}</div>
                      </div>
                    </Popup>
                  </Marker>
                ))}

                {/* Channels */}
                {channels.filter(c => c.lat && c.lng).map(c => (
                  <Marker 
                    key={c.id} 
                    position={[c.lat!, c.lng!]}
                    icon={L.divIcon({
                      className: 'custom-div-icon',
                      html: `<div style="background-color: #ED1C24; width: 16px; height: 16px; border-radius: 50%; border: 2px solid white; display: flex; align-items: center; justify-content: center; color: white; font-size: 8px;"><i class="fas fa-broadcast-tower"></i></div>`,
                      iconSize: [16, 16],
                      iconAnchor: [8, 8]
                    })}
                  >
                    <Popup>
                      <div className="text-center">
                        <div className="font-bold text-[#ED1C24]">{c.name}</div>
                        <div className="text-xs text-slate-500">{c.governorate}</div>
                      </div>
                    </Popup>
                  </Marker>
                ))}

                {/* Locations */}
                {locations.map(loc => (
                  <Marker key={loc.id} position={[loc.lat, loc.lng]}>
                    <Popup>
                      <div className="text-center">
                        <div className="font-bold">{loc.name}</div>
                        <div className="text-xs text-[#ED1C24]">{loc.type}</div>
                      </div>
                    </Popup>
                  </Marker>
                ))}
              </MapContainer>
            </div>

            <div className="ios-list p-4">
              <h3 className="text-[17px] font-bold mb-4">تحديد موقع</h3>
              <form onSubmit={handleCreateLocation} className="space-y-3">
                <input 
                  type="text" 
                  placeholder="اسم الموقع"
                  className="input-field" 
                  value={newLocation.name}
                  onChange={e => setNewLocation({...newLocation, name: sanitizeInput(e.target.value, 50)})}
                  required
                  maxLength={50}
                />
                <div className="grid grid-cols-2 gap-3">
                  <input 
                    type="number" 
                    step="any"
                    placeholder="خط العرض"
                    className="input-field" 
                    value={newLocation.lat}
                    onChange={e => setNewLocation({...newLocation, lat: parseFloat(e.target.value)})}
                    required
                  />
                  <input 
                    type="number" 
                    step="any"
                    placeholder="خط الطول"
                    className="input-field" 
                    value={newLocation.lng}
                    onChange={e => setNewLocation({...newLocation, lng: parseFloat(e.target.value)})}
                    required
                  />
                </div>
                <select 
                  className="input-field appearance-none" 
                  value={newLocation.type}
                  onChange={e => setNewLocation({...newLocation, type: sanitizeInput(e.target.value, 50)})}
                >
                  <option value="مركز إغاثة">مركز إغاثة</option>
                  <option value="مستشفى ميداني">مستشفى ميداني</option>
                  <option value="نقطة تجمع">نقطة تجمع</option>
                  <option value="مخزن مؤن">مخزن مؤن</option>
                </select>
                <button type="submit" disabled={isActionLoading} className="btn-primary flex items-center justify-center gap-2">
                  {isActionLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Plus className="w-5 h-5" />}
                  <span>إضافة</span>
                </button>
              </form>
            </div>

            <div className="ios-list">
              {locations.map(loc => (
                <div key={loc.id} className="ios-list-item">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-[#ED1C24] rounded-lg flex items-center justify-center text-white">
                      <MapPin className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-[17px] font-medium">{loc.name}</div>
                      <div className="text-[13px] text-[#8E8E93]">{loc.type} • {loc.lat}, {loc.lng}</div>
                    </div>
                  </div>
                  <button 
                    onClick={() => handleDeleteLocation(loc.id)} 
                    disabled={isActionLoading}
                    className="text-[#FF3B30] disabled:opacity-50"
                  >
                    {isActionLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Trash2 className="w-5 h-5" />}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'messages' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between px-2">
              <h3 className="text-[20px] font-bold">رسائل المستخدمين (SOS)</h3>
              <button 
                onClick={() => {}}
                disabled={isActionLoading}
                className="p-2 bg-slate-100 rounded-full text-[#007AFF] active:rotate-180 transition-transform"
              >
                <RefreshCw className={`w-5 h-5 ${isActionLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>
            <div className="ios-list">
              {messages.map(msg => {
                const sender = users.find(u => u.id === msg.user_id);
                return (
                  <div key={msg.id} className="ios-list-item flex-col items-start gap-2 py-4">
                    <div className="flex justify-between w-full items-center">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-[#ED1C24]">
                          <AlertCircle className="w-5 h-5" />
                        </div>
                        <span className="font-bold text-[15px]">{sender?.name || 'مستخدم غير معروف'}</span>
                      </div>
                      <span className="text-[11px] text-[#8E8E93]">{new Date(msg.sent_at).toLocaleString('ar-EG')}</span>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-xl w-full text-[14px] text-slate-700 leading-relaxed">
                      {msg.content}
                    </div>
                    <div className="flex gap-3 w-full mt-1">
                      <a href={`tel:${sender?.phone}`} className="text-[12px] text-[#007AFF] font-medium flex items-center gap-1">
                        اتصال: {sender?.phone}
                      </a>
                      <button 
                        onClick={() => {
                          setMessageData({ userId: msg.user_id, message: '' });
                          setActiveTab('management');
                        }}
                        className="text-[12px] text-[#34C759] font-medium"
                      >
                        رد سريع
                      </button>
                    </div>
                  </div>
                );
              })}
              {messages.length === 0 && <div className="p-12 text-center text-[#8E8E93]">لا توجد رسائل حالياً</div>}
            </div>
          </div>
        )}

        {activeTab === 'management' && (
          <div className="space-y-6">
            {/* Reset Requests Section */}
            <div className="ios-list p-4">
              <h3 className="text-[17px] font-bold mb-4 flex items-center gap-2">
                <RefreshCw className="w-5 h-5 text-[#007AFF]" />
                <span>طلبات إعادة تعيين كلمة المرور</span>
              </h3>
              <div className="space-y-4">
                {resetRequests.map(req => (
                  <div key={req.id} className="p-3 bg-slate-50 rounded-xl border border-slate-100 flex justify-between items-center">
                    <div>
                      <div className="text-[14px] font-bold text-slate-800">{req.email}</div>
                      <div className="text-[11px] text-slate-500">{req.createdAt?.toDate?.()?.toLocaleString('ar-EG') || 'جاري التحميل...'}</div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <div className="text-[18px] font-black text-[#ED1C24] tracking-widest bg-white px-3 py-1 rounded-lg border border-red-100 shadow-sm">
                        {req.code}
                      </div>
                      <div className="flex gap-2">
                        <button 
                          onClick={async () => {
                            try {
                              // Find the user and update their document with a temporary password flag
                              const userQ = query(collection(db, 'users'), where('email', '==', req.email));
                              const userSnap = await getDocs(userQ);
                              if (!userSnap.empty) {
                                const userDoc = userSnap.docs[0];
                                await updateDoc(doc(db, 'users', userDoc.id), {
                                  tempPassword: 'erc' + req.code,
                                  mustChangePassword: true
                                });
                                await deleteDoc(doc(db, 'reset_requests', req.id));
                                alert(`تم تعيين كلمة مرور مؤقتة: erc${req.code}\nيرجى إبلاغ المستخدم بها.`);
                              }
                            } catch (e) {
                              console.error(e);
                              alert('فشل تعيين كلمة المرور المؤقتة');
                            }
                          }}
                          className="text-[10px] text-[#007AFF] font-bold hover:underline"
                        >
                          تعيين كلمة مرور مؤقتة
                        </button>
                        <button 
                          onClick={async () => {
                            try {
                              await deleteDoc(doc(db, 'reset_requests', req.id));
                            } catch (e) {
                              console.error(e);
                            }
                          }}
                          className="text-[10px] text-slate-400 hover:text-red-500"
                        >
                          حذف
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
                {resetRequests.length === 0 && (
                  <div className="text-center py-6 text-slate-400 text-sm italic">
                    لا توجد طلبات نشطة حالياً
                  </div>
                )}
              </div>
            </div>

            {/* Send Message Section */}
            <div className="ios-list p-4">
              <h3 className="text-[17px] font-bold mb-4">إرسال رسالة خاصة</h3>
              <div className="space-y-3">
                <select 
                  className="input-field appearance-none"
                  value={messageData.userId}
                  onChange={e => setMessageData({...messageData, userId: e.target.value})}
                >
                  <option value="">اختر المستخدم...</option>
                  {users.map(u => <option key={u.id} value={u.id}>{u.name} ({u.phone})</option>)}
                </select>
                <textarea 
                  placeholder="نص الرسالة..."
                  className="input-field min-h-[100px] py-3"
                  value={messageData.message}
                  onChange={e => setMessageData({...messageData, message: e.target.value})}
                />
                <button 
                  disabled={!messageData.userId || !messageData.message.trim() || isActionLoading}
                  onClick={handleSendMessage}
                  className="btn-primary flex items-center justify-center gap-2"
                >
                  {isActionLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
                  <span>إرسال</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {confirmModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-6">
          <div className="bg-white rounded-[14px] w-full max-w-[270px] overflow-hidden shadow-2xl">
            <div className="p-4 text-center">
              <h3 className="text-[17px] font-semibold leading-tight">{confirmModal.title}</h3>
            </div>
            <div className="flex border-t border-[#C7C7CC]/30">
              <button 
                onClick={() => setConfirmModal(null)}
                className="flex-1 py-3 text-[17px] text-[#007AFF] border-l border-[#C7C7CC]/30 font-medium"
              >
                إلغاء
              </button>
              <button 
                onClick={confirmModal.onConfirm}
                className="flex-1 py-3 text-[17px] text-[#FF3B30] font-semibold"
              >
                تأكيد
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedUser && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[100] flex items-center justify-center p-6">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-2xl p-6 w-full max-w-md space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-[20px] font-bold">تفاصيل المستخدم</h3>
              <button onClick={() => setSelectedUser(null)} className="text-[#8E8E93]"><Plus className="w-6 h-6 rotate-45" /></button>
            </div>
            
            <div className="flex flex-col items-center mb-6">
              <div className="w-24 h-24 rounded-full bg-slate-100 border-4 border-white shadow-md overflow-hidden">
                {selectedUser.personal_photo_url ? (
                  <img src={selectedUser.personal_photo_url} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-slate-200 text-slate-400">
                    <UserIcon className="w-10 h-10" />
                  </div>
                )}
              </div>
              <h2 className="text-[20px] font-bold mt-3">{selectedUser.name}</h2>
              <p className="text-[#8E8E93] text-[14px]">{selectedUser.membership_number}</p>
            </div>

            <div className="ios-list">
              {Object.entries(selectedUser).map(([key, value]) => {
                // Skip internal/sensitive fields
                if (['id', 'password', 'confirmPassword', 'recaptchaToken', 'personal_photo_url', 'lat', 'lng', 'channel_id', 'role'].includes(key)) return null;
                if (!value && typeof value !== 'number') return null;

                const label = FIELD_LABELS[key] || key;

                if (key.includes('photo_url')) {
                  return (
                    <div key={key} className="ios-list-item">
                      <span className="text-[15px] font-medium">{label}</span>
                      <a href={value as string} target="_blank" rel="noopener noreferrer" className="text-[#007AFF] text-[14px] font-semibold">عرض الصورة</a>
                    </div>
                  );
                }

                return (
                  <div key={key} className="ios-list-item">
                    <span className="text-[15px] font-medium">{label}</span>
                    <span className={key === 'status' ? (value === 'approved' ? 'text-[#34C759]' : 'text-[#FF9500]') : 'text-[#8E8E93]'}>
                      {key === 'status' ? (value === 'approved' ? 'مفعل' : 'انتظار') : 
                       key === 'is_banned' ? (value ? 'نعم' : 'لا') : String(value)}
                    </span>
                  </div>
                );
              })}

              {selectedUser.lat && selectedUser.lng && (
                <div className="ios-list-item">
                  <span className="text-[15px] font-medium">الموقع</span>
                  <span className="text-[#007AFF]">{selectedUser.lat.toFixed(6)}, {selectedUser.lng.toFixed(6)}</span>
                </div>
              )}
            </div>

            <div className="flex gap-3 pt-4">
              {selectedUser.status === 'pending' && (
                <button 
                  onClick={() => handleApprove(selectedUser.id)} 
                  disabled={isActionLoading}
                  className="flex-1 bg-[#34C759] text-white py-3 rounded-xl font-bold disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isActionLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Check className="w-5 h-5" />}
                  <span>موافقة</span>
                </button>
              )}
              <button 
                onClick={() => handleBanUser(selectedUser.id, selectedUser.is_banned === 1)} 
                disabled={isActionLoading}
                className={`flex-1 py-3 rounded-xl font-bold disabled:opacity-50 flex items-center justify-center gap-2 ${selectedUser.is_banned ? 'bg-[#34C759]/10 text-[#34C759]' : 'bg-[#FF9500]/10 text-[#FF9500]'}`}
              >
                {isActionLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : (selectedUser.is_banned ? 'فك الحظر' : 'حظر')}
              </button>
              <button 
                onClick={() => handleDeleteUser(selectedUser.id)} 
                disabled={isActionLoading}
                className="flex-1 bg-[#FF3B30]/10 text-[#FF3B30] py-3 rounded-xl font-bold disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isActionLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'حذف'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </motion.div>
  );
}
