import { useState } from 'react';
import { supabase } from '../../lib/supabase';

export default function SMTPTest() {
  const [testEmail, setTestEmail] = useState('');
  const [testResult, setTestResult] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);

  const runTests = async () => {
    setIsLoading(true);
    setTestResult(null);

    const results = {
      timestamp: new Date().toISOString(),
      tests: [] as any[]
    };

    // Test 1: Check Supabase connection
    try {
      const { data, error } = await supabase.auth.getSession();
      results.tests.push({
        name: 'Supabase Connection',
        status: error ? 'FAIL' : 'PASS',
        details: error ? error.message : 'Connected successfully'
      });
    } catch (err: any) {
      results.tests.push({
        name: 'Supabase Connection',
        status: 'FAIL',
        details: err.message
      });
    }

    // Test 2: Try to send verification email
    if (testEmail) {
      try {
        const { data, error } = await supabase.auth.signInWithOtp({
          email: testEmail,
          options: {
            shouldCreateUser: false
          }
        });

        results.tests.push({
          name: 'Send OTP Email',
          status: error ? 'FAIL' : 'PASS',
          details: error ? error.message : 'Email sent successfully',
          errorCode: error?.status,
          fullError: error
        });
      } catch (err: any) {
        results.tests.push({
          name: 'Send OTP Email',
          status: 'FAIL',
          details: err.message,
          fullError: err
        });
      }

      // Test 3: Try password reset
      try {
        const { data, error } = await supabase.auth.resetPasswordForEmail(testEmail, {
          redirectTo: `${window.location.origin}/reset-password`
        });

        results.tests.push({
          name: 'Send Password Reset',
          status: error ? 'FAIL' : 'PASS',
          details: error ? error.message : 'Reset email sent successfully',
          errorCode: error?.status,
          fullError: error
        });
      } catch (err: any) {
        results.tests.push({
          name: 'Send Password Reset',
          status: 'FAIL',
          details: err.message,
          fullError: err
        });
      }
    }

    setTestResult(results);
    setIsLoading(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-blue-50 py-12 px-4">
      <div className="max-w-4xl mx-auto">
        <div className="bg-white rounded-2xl shadow-xl p-8">
          <div className="flex items-center gap-3 mb-6">
            <i className="ri-mail-settings-line text-3xl text-purple-600"></i>
            <h1 className="text-3xl font-bold text-gray-900">SMTP Diagnostic Tool</h1>
          </div>

          <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 mb-6">
            <div className="flex items-start">
              <i className="ri-alert-line text-yellow-600 text-xl mr-3 mt-0.5"></i>
              <div>
                <h3 className="font-semibold text-yellow-800 mb-1">Email System Issue Detected</h3>
                <p className="text-sm text-yellow-700">
                  Your SMTP configuration is preventing emails from being sent. This tool will help diagnose the issue.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Test Email Address
              </label>
              <input
                type="email"
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                placeholder="Enter your email to test"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
              />
              <p className="text-xs text-gray-500 mt-1">
                We'll attempt to send test emails to this address
              </p>
            </div>

            <button
              onClick={runTests}
              disabled={isLoading || !testEmail}
              className="w-full bg-purple-600 text-white py-3 rounded-lg font-semibold hover:bg-purple-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <i className="ri-loader-4-line animate-spin"></i>
                  Running Tests...
                </>
              ) : (
                <>
                  <i className="ri-play-circle-line"></i>
                  Run Diagnostic Tests
                </>
              )}
            </button>
          </div>

          {testResult && (
            <div className="mt-8 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-gray-900">Test Results</h2>
                <span className="text-sm text-gray-500">{new Date(testResult.timestamp).toLocaleString()}</span>
              </div>

              {testResult.tests.map((test: any, index: number) => (
                <div
                  key={index}
                  className={`border-l-4 p-4 rounded-r-lg ${
                    test.status === 'PASS'
                      ? 'bg-green-50 border-green-500'
                      : 'bg-red-50 border-red-500'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <i
                          className={`${
                            test.status === 'PASS'
                              ? 'ri-checkbox-circle-fill text-green-600'
                              : 'ri-close-circle-fill text-red-600'
                          } text-xl`}
                        ></i>
                        <h3 className="font-semibold text-gray-900">{test.name}</h3>
                        <span
                          className={`px-2 py-1 rounded text-xs font-medium ${
                            test.status === 'PASS'
                              ? 'bg-green-100 text-green-800'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {test.status}
                        </span>
                      </div>
                      <p className="text-sm text-gray-700 mb-2">{test.details}</p>
                      {test.errorCode && (
                        <p className="text-xs text-gray-500">Error Code: {test.errorCode}</p>
                      )}
                      {test.fullError && (
                        <details className="mt-2">
                          <summary className="text-xs text-gray-600 cursor-pointer hover:text-gray-800">
                            View Full Error Details
                          </summary>
                          <pre className="mt-2 p-3 bg-gray-900 text-green-400 rounded text-xs overflow-x-auto">
                            {JSON.stringify(test.fullError, null, 2)}
                          </pre>
                        </details>
                      )}
                    </div>
                  </div>
                </div>
              ))}

              <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 mt-6">
                <h3 className="font-semibold text-blue-900 mb-3 flex items-center gap-2">
                  <i className="ri-lightbulb-line"></i>
                  Next Steps to Fix SMTP
                </h3>
                <ol className="space-y-2 text-sm text-blue-800">
                  <li className="flex items-start gap-2">
                    <span className="font-bold">1.</span>
                    <span>Go to your <strong>Supabase Dashboard</strong> → <strong>Authentication</strong> → <strong>Email Templates</strong></span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-bold">2.</span>
                    <span>Click <strong>SMTP Settings</strong> at the top</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-bold">3.</span>
                    <span>Verify your settings for <strong>support@winwize.ng</strong>:</span>
                  </li>
                </ol>
                <div className="mt-4 bg-white rounded p-4 font-mono text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="text-gray-600">SMTP Host:</div>
                    <div className="text-gray-900">mail.winwize.ng (or your provider's SMTP)</div>
                    <div className="text-gray-600">SMTP Port:</div>
                    <div className="text-gray-900">587 (TLS) or 465 (SSL)</div>
                    <div className="text-gray-600">Username:</div>
                    <div className="text-gray-900">support@winwize.ng</div>
                    <div className="text-gray-600">Password:</div>
                    <div className="text-gray-900">Your email password</div>
                    <div className="text-gray-600">Sender Email:</div>
                    <div className="text-gray-900">support@winwize.ng</div>
                  </div>
                </div>
                <p className="text-sm text-blue-800 mt-4">
                  <strong>Don't know your SMTP settings?</strong> Contact your email hosting provider (whoever hosts winwize.ng) and ask for "SMTP server settings for support@winwize.ng"
                </p>
              </div>
            </div>
          )}

          <div className="mt-8 border-t pt-6">
            <h3 className="font-semibold text-gray-900 mb-3">Common SMTP Issues:</h3>
            <div className="space-y-3">
              <div className="flex items-start gap-3">
                <i className="ri-error-warning-line text-red-500 text-lg mt-0.5"></i>
                <div>
                  <p className="font-medium text-gray-900">Wrong Password</p>
                  <p className="text-sm text-gray-600">Most common issue - double-check your email password</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <i className="ri-error-warning-line text-red-500 text-lg mt-0.5"></i>
                <div>
                  <p className="font-medium text-gray-900">SMTP Not Enabled</p>
                  <p className="text-sm text-gray-600">Contact your hosting provider to enable SMTP for your email</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <i className="ri-error-warning-line text-red-500 text-lg mt-0.5"></i>
                <div>
                  <p className="font-medium text-gray-900">Wrong Port</p>
                  <p className="text-sm text-gray-600">Try both 587 (TLS) and 465 (SSL)</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <i className="ri-error-warning-line text-red-500 text-lg mt-0.5"></i>
                <div>
                  <p className="font-medium text-gray-900">2FA Enabled</p>
                  <p className="text-sm text-gray-600">If using Gmail/Google, you need an app-specific password</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
