import { Link, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { supabase, authHelpers } from '../../lib/supabase';
import { AlertModal } from '../../components/Modal';

// ✅ Bank code mapping for Nigerian banks
const BANK_CODES: Record<string, string> = {
  'GTBank': '058',
  'Access Bank': '044',
  'Zenith Bank': '057',
  'First Bank': '011',
  'UBA': '033',
  'Union Bank': '032',
  'Fidelity Bank': '070',
  'Sterling Bank': '232',
  'Stanbic IBTC': '221',
  'Polaris Bank': '076',
  'Wema Bank': '035',
  'Ecobank': '050',
  'FCMB': '214',
  'Keystone Bank': '082',
  'Providus Bank': '101',
  'Kuda Bank': '090267',
  'OPay': '999992',
  'PalmPay': '999991',
  'Moniepoint': '50515'
};

export default function KycPage() {
  const navigate = useNavigate();
  const [userProfile, setUserProfile] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [kycData, setKycData] = useState<any>(null);
  
  // ✅ NEW: Separate name fields
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [otherName, setOtherName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [idType, setIdType] = useState('nin');
  const [idNumber, setIdNumber] = useState('');
  const [bvn, setBvn] = useState('');
  
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');

  const [formData, setFormData] = useState({
    firstName: '',
    otherName: '',
    lastName: '',
    phoneNumber: '',
    bvn: '',
    idType: '',
    idNumber: '',
    bankName: '',
    accountNumber: '',
    accountName: '',
    idDocument: null as File | null,
    proofOfAddress: null as File | null
  });

  // ✅ ADD: Modal states
  const [showAlertModal, setShowAlertModal] = useState(false);
  const [alertModalConfig, setAlertModalConfig] = useState({
    type: 'info' as 'success' | 'error' | 'warning' | 'info',
    title: '',
    message: ''
  });

  useEffect(() => {
    const loadData = async () => {
      try {
        const user = await authHelpers.getCurrentUser();
        if (!user) {
          navigate('/login');
          return;
        }
        
        const profile = await authHelpers.getProfile(user.id);
        setUserProfile(profile);
        
        // Load existing KYC data
        const { data: existingKyc } = await supabase
          .from('kyc_verifications')
          .select('*')
          .eq('user_id', user.id)
          .single();
        
        if (existingKyc) {
          setKycData(existingKyc);
          
          // ✅ Split full name into parts if it exists
          const fullName = existingKyc.full_name || profile?.full_name || '';
          const nameParts = fullName.trim().split(' ');
          if (nameParts.length >= 2) {
            setFirstName(nameParts[0]);
            setLastName(nameParts[nameParts.length - 1]);
            if (nameParts.length > 2) {
              setOtherName(nameParts.slice(1, -1).join(' '));
            }
          } else if (nameParts.length === 1) {
            setFirstName(nameParts[0]);
          }
          
          setDateOfBirth(existingKyc.date_of_birth || '');
          setPhoneNumber(existingKyc.phone_number || '');
          setIdType(existingKyc.id_type || 'nin');
          setIdNumber(existingKyc.id_number || '');
          setBvn(existingKyc.bvn || '');
          setBankName(existingKyc.bank_name || '');
          setAccountNumber(existingKyc.account_number || '');
          setAccountName(existingKyc.account_name || '');
        } else if (profile?.full_name) {
          // ✅ Pre-fill from profile if no KYC exists
          const nameParts = profile.full_name.trim().split(' ');
          if (nameParts.length >= 2) {
            setFirstName(nameParts[0]);
            setLastName(nameParts[nameParts.length - 1]);
            if (nameParts.length > 2) {
              setOtherName(nameParts.slice(1, -1).join(' '));
            }
          } else if (nameParts.length === 1) {
            setFirstName(nameParts[0]);
          }
        }
      } catch (error) {
        console.error('Load error:', error);
      } finally {
        setIsLoading(false);
      }
    };
    loadData();
  }, [navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // ✅ Combine names into full name
    const fullName = [firstName.trim(), otherName.trim(), lastName.trim()]
      .filter(Boolean)
      .join(' ');
    
    if (!firstName || !lastName || !dateOfBirth || !phoneNumber || !idNumber) {
      setAlertModalConfig({
        type: 'warning',
        title: 'Missing Information',
        message: '⚠️ Please fill in all required fields'
      });
      setShowAlertModal(true);
      return;
    }

    if (idType === 'nin' && idNumber.length !== 11) {
      setAlertModalConfig({
        type: 'warning',
        title: 'Invalid NIN',
        message: '⚠️ NIN must be exactly 11 digits'
      });
      setShowAlertModal(true);
      return;
    }

    if (bvn && bvn.length !== 11) {
      setAlertModalConfig({
        type: 'warning',
        title: 'Invalid BVN',
        message: '⚠️ BVN must be exactly 11 digits'
      });
      setShowAlertModal(true);
      return;
    }

    if (phoneNumber.length !== 11) {
      setAlertModalConfig({
        type: 'warning',
        title: 'Invalid Phone Number',
        message: '⚠️ Phone number must be exactly 11 digits'
      });
      setShowAlertModal(true);
      return;
    }

    if (!bankName || !accountNumber || !accountName) {
      setAlertModalConfig({
        type: 'warning',
        title: 'Missing Bank Details',
        message: '⚠️ Please fill in all bank account details'
      });
      setShowAlertModal(true);
      return;
    }

    if (accountNumber.length !== 10) {
      setAlertModalConfig({
        type: 'warning',
        title: 'Invalid Account Number',
        message: '⚠️ Account number must be exactly 10 digits'
      });
      setShowAlertModal(true);
      return;
    }

    // ✅ Get bank code automatically
    const bankCode = BANK_CODES[bankName];
    if (!bankCode) {
      setAlertModalConfig({
        type: 'error',
        title: 'Invalid Bank',
        message: '❌ Selected bank is not supported. Please contact support.'
      });
      setShowAlertModal(true);
      return;
    }

    console.log('🏦 Auto-mapping bank code:', bankName, '→', bankCode);

    setIsSubmitting(true);

    try {
      const user = await authHelpers.getCurrentUser();
      if (!user) {
        setAlertModalConfig({
          type: 'error',
          title: 'Error',
          message: '❌ User not found'
        });
        setShowAlertModal(true);
        setIsSubmitting(false);
        return;
      }

      const kycPayload = {
        user_id: user.id,
        full_name: fullName,
        date_of_birth: dateOfBirth,
        phone_number: phoneNumber,
        id_type: idType,
        id_number: idNumber,
        bvn: bvn || null,
        bank_name: bankName,
        bank_code: bankCode, // ✅ Automatically include bank code
        account_number: accountNumber,
        account_name: accountName,
        status: 'pending',
        submitted_at: new Date().toISOString()
      };

      console.log('💾 Saving KYC with bank code:', kycPayload);

      if (kycData) {
        // Update existing KYC
        const { error } = await supabase
          .from('kyc_verifications')
          .update(kycPayload)
          .eq('user_id', user.id);

        if (error) {
          console.error('KYC update error:', error);
          throw error;
        }
        setAlertModalConfig({
          type: 'success',
          title: 'Success',
          message: '✅ KYC information updated successfully! Please wait for admin approval.'
        });
        setShowAlertModal(true);
      } else {
        // Create new KYC
        const { error } = await supabase
          .from('kyc_verifications')
          .insert(kycPayload);

        if (error) {
          console.error('KYC insert error:', error);
          throw error;
        }
        setAlertModalConfig({
          type: 'success',
          title: 'Success',
          message: '✅ KYC verification submitted successfully! Please wait for admin approval.'
        });
        setShowAlertModal(true);
      }

      setTimeout(() => {
        navigate('/profile');
      }, 2000);
    } catch (error: any) {
      console.error('KYC submission error:', error);
      setAlertModalConfig({
        type: 'error',
        title: 'Submission Failed',
        message: `❌ Failed to submit KYC: ${error?.message || 'Please try again'}`
      });
      setShowAlertModal(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: '#FBFDFF' }}>
        <div className="text-center">
          <i className="ri-loader-4-line text-5xl text-blue-600 animate-spin"></i>
          <p className="text-gray-600 mt-4">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#FBFDFF' }}>
      {/* Navigation */}
      <nav className="bg-gradient-to-r from-blue-600 to-blue-700 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <Link to="/dashboard" className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center">
                <i className="ri-brain-line text-2xl text-blue-600"></i>
              </div>
              <span className="hidden sm:block text-white text-xl font-bold" style={{ fontFamily: '"Pacifico", serif' }}>BrainCash</span>
            </Link>
            <Link to="/profile" className="text-white hover:text-gray-200 transition-colors">
              <i className="ri-arrow-left-line text-xl mr-2"></i>
              <span className="hidden sm:inline">Back to Profile</span>
            </Link>
          </div>
        </div>
      </nav>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="w-20 h-20 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <i className="ri-shield-check-line text-4xl text-blue-600"></i>
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">KYC Verification</h1>
          <p className="text-gray-600">Complete your identity verification to withdraw funds</p>
        </div>

        {/* Status Card */}
        {kycData && (
          <div className={`rounded-2xl p-6 mb-8 ${
            kycData.status === 'approved' ? 'bg-green-50 border-2 border-green-200' :
            kycData.status === 'pending' ? 'bg-yellow-50 border-2 border-yellow-200' :
            'bg-red-50 border-2 border-red-200'
          }`}>
            <div className="flex items-start gap-4">
              <div className={`w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0 ${
                kycData.status === 'approved' ? 'bg-green-100' :
                kycData.status === 'pending' ? 'bg-yellow-100' :
                'bg-red-100'
              }`}>
                <i className={`text-2xl ${
                  kycData.status === 'approved' ? 'ri-checkbox-circle-fill text-green-600' :
                  kycData.status === 'pending' ? 'ri-time-line text-yellow-600' :
                  'ri-error-warning-line text-red-600'
                }`}></i>
              </div>
              <div className="flex-1">
                <h3 className={`text-xl font-bold mb-1 ${
                  kycData.status === 'approved' ? 'text-green-900' :
                  kycData.status === 'pending' ? 'text-yellow-900' :
                  'text-red-900'
                }`}>
                  {kycData.status === 'approved' ? 'Verification Approved ✓' :
                   kycData.status === 'pending' ? 'Verification Pending' :
                   'Verification Rejected'}
                </h3>
                <p className={`text-sm ${
                  kycData.status === 'approved' ? 'text-green-700' :
                  kycData.status === 'pending' ? 'text-yellow-700' :
                  'text-red-700'
                }`}>
                  {kycData.status === 'approved' 
                    ? 'Your identity has been verified. You can now withdraw funds.'
                    : kycData.status === 'pending'
                    ? 'Your KYC submission is under review. This usually takes 24-48 hours.'
                    : 'Your KYC was rejected. Please update your information and resubmit.'}
                </p>
                {kycData.rejection_reason && (
                  <p className="text-sm text-red-700 mt-2">
                    <strong>Reason:</strong> {kycData.rejection_reason}
                  </p>
                )}
                {kycData.submitted_at && (
                  <p className="text-xs opacity-75 mt-2">
                    Submitted: {new Date(kycData.submitted_at).toLocaleString()}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* KYC Form */}
        <div className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-6">
            {kycData ? 'Update Verification Information' : 'Submit Verification Information'}
          </h2>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Personal Information */}
            <div>
              <h3 className="text-lg font-bold text-gray-900 mb-4">Personal Information</h3>
              <div className="grid md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    First Name <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-colors text-gray-900"
                    placeholder="John"
                    required
                    disabled={kycData?.status === 'approved'}
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Other Name <span className="text-gray-500">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    value={otherName}
                    onChange={(e) => setOtherName(e.target.value)}
                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-colors text-gray-900"
                    placeholder="Middle name"
                    disabled={kycData?.status === 'approved'}
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Last Name <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-colors text-gray-900"
                    placeholder="Doe"
                    required
                    disabled={kycData?.status === 'approved'}
                  />
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-4 mt-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Date of Birth <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="date"
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-colors text-gray-900"
                    required
                    disabled={kycData?.status === 'approved'}
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Phone Number <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="tel"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-colors text-gray-900"
                    placeholder="08012345678"
                    maxLength={11}
                    required
                    disabled={kycData?.status === 'approved'}
                  />
                </div>
              </div>
            </div>

            {/* Identity Verification */}
            <div>
              <h3 className="text-lg font-bold text-gray-900 mb-4">Identity Verification</h3>
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    ID Type <span className="text-red-600">*</span>
                  </label>
                  <select
                    value={idType}
                    onChange={(e) => setIdType(e.target.value)}
                    className="w-full px-4 py-3 pr-10 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-colors text-gray-900 appearance-none bg-white cursor-pointer"
                    disabled={kycData?.status === 'approved'}
                  >
                    <option value="nin">National Identity Number (NIN)</option>
                    <option value="drivers_license">Driver's License</option>
                    <option value="voters_card">Voter's Card</option>
                    <option value="international_passport">International Passport</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    ID Number <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={idNumber}
                    onChange={(e) => setIdNumber(e.target.value)}
                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-colors text-gray-900"
                    placeholder={idType === 'nin' ? '12345678901' : 'Enter ID number'}
                    maxLength={idType === 'nin' ? 11 : undefined}
                    required
                    disabled={kycData?.status === 'approved'}
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Upload ID Document <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={(e) => setFormData(prev => ({ ...prev, idDocument: e.target.files?.[0] || null }))}
                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-colors text-gray-900"
                    disabled={kycData?.status === 'approved'}
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Upload a clear photo or scan of your ID document (JPG, PNG, or PDF)
                  </p>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Bank Verification Number (BVN) <span className="text-gray-500">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    value={bvn}
                    onChange={(e) => setBvn(e.target.value)}
                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-colors text-gray-900"
                    placeholder="12345678901"
                    maxLength={11}
                    disabled={kycData?.status === 'approved'}
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Providing your BVN speeds up verification
                  </p>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Proof of Address <span className="text-gray-500">(Optional)</span>
                  </label>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={(e) => setFormData(prev => ({ ...prev, proofOfAddress: e.target.files?.[0] || null }))}
                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-colors text-gray-900"
                    disabled={kycData?.status === 'approved'}
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Upload a utility bill, bank statement, or government letter (JPG, PNG, or PDF)
                  </p>
                </div>
              </div>
            </div>

            {/* Bank Account Details */}
            <div>
              <h3 className="text-lg font-bold text-gray-900 mb-4">Bank Account Details (For Withdrawals)</h3>
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Bank Name <span className="text-red-600">*</span>
                  </label>
                  <select
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="w-full px-4 py-3 pr-10 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-colors text-gray-900 appearance-none bg-white cursor-pointer"
                    required
                    disabled={kycData?.status === 'approved'}
                  >
                    <option value="">Select your bank</option>
                    <option value="GTBank">GTBank</option>
                    <option value="Access Bank">Access Bank</option>
                    <option value="Zenith Bank">Zenith Bank</option>
                    <option value="First Bank">First Bank</option>
                    <option value="UBA">UBA</option>
                    <option value="Union Bank">Union Bank</option>
                    <option value="Fidelity Bank">Fidelity Bank</option>
                    <option value="Sterling Bank">Sterling Bank</option>
                    <option value="Stanbic IBTC">Stanbic IBTC</option>
                    <option value="Polaris Bank">Polaris Bank</option>
                    <option value="Wema Bank">Wema Bank</option>
                    <option value="Ecobank">Ecobank</option>
                    <option value="FCMB">FCMB</option>
                    <option value="Keystone Bank">Keystone Bank</option>
                    <option value="Providus Bank">Providus Bank</option>
                    <option value="Kuda Bank">Kuda Bank</option>
                    <option value="OPay">OPay</option>
                    <option value="PalmPay">PalmPay</option>
                    <option value="Moniepoint">Moniepoint</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Account Number <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-colors text-gray-900"
                    placeholder="10-digit account number"
                    maxLength={10}
                    required
                    disabled={kycData?.status === 'approved'}
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Account Name <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={accountName}
                    onChange={(e) => setAccountName(e.target.value)}
                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-colors text-gray-900"
                    placeholder="Account holder name (must match your ID)"
                    required
                    disabled={kycData?.status === 'approved'}
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    ⚠️ This account will be used for all withdrawals. Contact admin to change it later.
                  </p>
                </div>
              </div>
            </div>

            {/* Important Notice */}
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
              <div className="flex items-start gap-3">
                <i className="ri-information-line text-blue-600 text-xl flex-shrink-0"></i>
                <div>
                  <h4 className="font-semibold text-blue-900 mb-1">Important Information</h4>
                  <ul className="text-sm text-blue-700 space-y-1">
                    <li>• All information must match your government-issued ID</li>
                    <li>• Bank account name must match your full name</li>
                    <li>• Verification usually takes 24-48 hours</li>
                    <li>• You'll be notified once your KYC is approved</li>
                    <li>• Your information is encrypted and secure</li>
                    <li>• Once approved, your bank account is locked for security</li>
                    <li>• Contact admin to change bank details after approval</li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Submit Button */}
            {kycData?.status !== 'approved' && (
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-gradient-to-r from-blue-600 to-blue-700 text-white px-6 py-4 rounded-xl font-bold text-lg hover:shadow-xl transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
              >
                {isSubmitting ? (
                  <span className="flex items-center justify-center gap-2">
                    <i className="ri-loader-4-line text-2xl animate-spin"></i>
                    Submitting...
                  </span>
                ) : (
                  <>
                    <i className="ri-shield-check-line mr-2"></i>
                    {kycData ? 'Update KYC Information' : 'Submit for Verification'}
                  </>
                )}
              </button>
            )}
          </form>
        </div>
      </div>

      {/* ✅ ADD: Alert Modal */}
      <AlertModal
        isOpen={showAlertModal}
        onClose={() => setShowAlertModal(false)}
        type={alertModalConfig.type}
        title={alertModalConfig.title}
        message={alertModalConfig.message}
        buttonText="OK"
      />
    </div>
  );
}
