
import React from 'react';
import { Link } from 'react-router-dom';
import { useState } from 'react';

export default function InstallGuidePage() {
  const [platform, setPlatform] = useState<'android' | 'ios'>('android');

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#FBFDFF' }}>
      {/* Navigation */}
      <nav className="bg-white shadow-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <Link to="/" className="flex items-center space-x-2">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-blue-700 rounded-full flex items-center justify-center">
                <i className="ri-money-dollar-circle-fill text-white text-xl"></i>
              </div>
              <span className="text-2xl font-bold text-gray-900">Winwise</span>
            </Link>
            <Link to="/" className="text-gray-700 hover:text-blue-600 font-medium">
              <i className="ri-arrow-left-line mr-2"></i>
              Back to Home
            </Link>
          </div>
        </div>
      </nav>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="w-20 h-20 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <i className="ri-smartphone-line text-4xl text-blue-600"></i>
          </div>
          <h1 className="text-4xl font-bold text-gray-900 mb-4">Add Winwise to Your Home Screen</h1>
          <p className="text-xl text-gray-600">Get instant access to Winwise like a native app</p>
        </div>

        {/* Platform Selector */}
        <div className="flex justify-center gap-4 mb-12">
          <button
            onClick={() => setPlatform('android')}
            className={`px-8 py-4 rounded-xl font-bold text-lg transition-all cursor-pointer whitespace-nowrap ${
              platform === 'android'
                ? 'bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-lg'
                : 'bg-white text-gray-700 border-2 border-gray-200 hover:border-blue-500'
            }`}
          >
            <i className="ri-android-fill mr-2"></i>
            Android
          </button>
          <button
            onClick={() => setPlatform('ios')}
            className={`px-8 py-4 rounded-xl font-bold text-lg transition-all cursor-pointer whitespace-nowrap ${
              platform === 'ios'
                ? 'bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-lg'
                : 'bg-white text-gray-700 border-2 border-gray-200 hover:border-blue-500'
            }`}
          >
            <i className="ri-apple-fill mr-2"></i>
            iOS (iPhone/iPad)
          </button>
        </div>

        {/* Android Instructions */}
        {platform === 'android' && (
          <div className="bg-white rounded-3xl shadow-xl p-8 border border-gray-100">
            <h2 className="text-2xl font-bold text-gray-900 mb-8 flex items-center gap-3">
              <i className="ri-android-fill text-3xl text-green-600"></i>
              Android Installation Guide
            </h2>

            <div className="space-y-8">
              {/* Step 1 */}
              <div className="flex gap-6">
                <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-white font-bold text-xl">1</span>
                </div>
                <div className="flex-1">
                  <h3 className="text-xl font-bold text-gray-900 mb-3">Open Chrome Browser</h3>
                  <p className="text-gray-600 leading-relaxed mb-4">
                    Visit <strong>winwise.ng</strong> using Google Chrome on your Android device.
                  </p>
                  <div className="bg-blue-50 border-2 border-blue-200 rounded-xl p-4">
                    <p className="text-blue-800 text-sm">
                      <i className="ri-information-line mr-2"></i>
                      Make sure you're using Chrome browser for the best experience.
                    </p>
                  </div>
                </div>
              </div>

              {/* Step 2 */}
              <div className="flex gap-6">
                <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-white font-bold text-xl">2</span>
                </div>
                <div className="flex-1">
                  <h3 className="text-xl font-bold text-gray-900 mb-3">Tap the Menu Icon</h3>
                  <p className="text-gray-600 leading-relaxed mb-4">
                    Tap the three vertical dots <strong>(⋮)</strong> in the top-right corner of Chrome.
                  </p>
                  <div className="bg-gray-100 rounded-xl p-6 text-center">
                    <i className="ri-more-2-fill text-6xl text-gray-600"></i>
                  </div>
                </div>
              </div>

              {/* Step 3 */}
              <div className="flex gap-6">
                <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-white font-bold text-xl">3</span>
                </div>
                <div className="flex-1">
                  <h3 className="text-xl font-bold text-gray-900 mb-3">Select "Add to Home Screen"</h3>
                  <p className="text-gray-600 leading-relaxed mb-4">
                    From the menu, tap <strong>"Add to Home screen"</strong> or <strong>"Install app"</strong>.
                  </p>
                  <div className="bg-gray-100 rounded-xl p-6">
                    <div className="flex items-center gap-3 text-gray-700">
                      <i className="ri-add-box-line text-3xl"></i>
                      <span className="font-semibold text-lg">Add to Home screen</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Step 4 */}
              <div className="flex gap-6">
                <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-white font-bold text-xl">4</span>
                </div>
                <div className="flex-1">
                  <h3 className="text-xl font-bold text-gray-900 mb-3">Confirm Installation</h3>
                  <p className="text-gray-600 leading-relaxed mb-4">
                    Tap <strong>"Add"</strong> or <strong>"Install"</strong> to confirm. Winwise will appear on your home screen!
                  </p>
                  <div className="bg-green-50 border-2 border-green-200 rounded-xl p-4">
                    <p className="text-green-800 font-semibold">
                      <i className="ri-checkbox-circle-line mr-2"></i>
                      You can now launch Winwise directly from your home screen!
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* iOS Instructions */}
        {platform === 'ios' && (
          <div className="bg-white rounded-3xl shadow-xl p-8 border border-gray-100">
            <h2 className="text-2xl font-bold text-gray-900 mb-8 flex items-center gap-3">
              <i className="ri-apple-fill text-3xl text-gray-900"></i>
              iOS Installation Guide
            </h2>

            <div className="space-y-8">
              {/* Step 1 */}
              <div className="flex gap-6">
                <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-white font-bold text-xl">1</span>
                </div>
                <div className="flex-1">
                  <h3 className="text-xl font-bold text-gray-900 mb-3">Open Safari Browser</h3>
                  <p className="text-gray-600 leading-relaxed mb-4">
                    Visit <strong>winwise.ng</strong> using Safari on your iPhone or iPad.
                  </p>
                  <div className="bg-blue-50 border-2 border-blue-200 rounded-xl p-4">
                    <p className="text-blue-800 text-sm">
                      <i className="ri-information-line mr-2"></i>
                      This feature only works in Safari browser on iOS devices.
                    </p>
                  </div>
                </div>
              </div>

              {/* Step 2 */}
              <div className="flex gap-6">
                <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-white font-bold text-xl">2</span>
                </div>
                <div className="flex-1">
                  <h3 className="text-xl font-bold text-gray-900 mb-3">Tap the Share Button</h3>
                  <p className="text-gray-600 leading-relaxed mb-4">
                    Tap the <strong>Share</strong> button at the bottom of Safari (square with arrow pointing up).
                  </p>
                  <div className="bg-gray-100 rounded-xl p-6 text-center">
                    <i className="ri-share-line text-6xl text-blue-600"></i>
                  </div>
                </div>
              </div>

              {/* Step 3 */}
              <div className="flex gap-6">
                <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-white font-bold text-xl">3</span>
                </div>
                <div className="flex-1">
                  <h3 className="text-xl font-bold text-gray-900 mb-3">Select "Add to Home Screen"</h3>
                  <p className="text-gray-600 leading-relaxed mb-4">
                    Scroll down and tap <strong>"Add to Home Screen"</strong> from the menu.
                  </p>
                  <div className="bg-gray-100 rounded-xl p-6">
                    <div className="flex items-center gap-3 text-gray-700">
                      <i className="ri-add-box-line text-3xl"></i>
                      <span className="font-semibold text-lg">Add to Home Screen</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Step 4 */}
              <div className="flex gap-6">
                <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-white font-bold text-xl">4</span>
                </div>
                <div className="flex-1">
                  <h3 className="text-xl font-bold text-gray-900 mb-3">Name and Add</h3>
                  <p className="text-gray-600 leading-relaxed mb-4">
                    You can edit the name if you want, then tap <strong>"Add"</strong> in the top-right corner.
                  </p>
                  <div className="bg-green-50 border-2 border-green-200 rounded-xl p-4">
                    <p className="text-green-800 font-semibold">
                      <i className="ri-checkbox-circle-line mr-2"></i>
                      Winwise is now on your home screen! Tap the icon to launch.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Benefits Section */}
        <div className="mt-12 bg-gradient-to-r from-blue-600 to-blue-700 rounded-3xl p-8 text-white">
          <h2 className="text-2xl font-bold mb-6 text-center">Why Add to Home Screen?</h2>
          <div className="grid md:grid-cols-3 gap-6">
            <div className="text-center">
              <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <i className="ri-flashlight-fill text-3xl"></i>
              </div>
              <h3 className="font-bold mb-2">Instant Access</h3>
              <p className="text-white/90 text-sm">Launch Winwise with one tap, just like a native app</p>
            </div>
            <div className="text-center">
              <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <i className="ri-notification-3-fill text-3xl"></i>
              </div>
              <h3 className="font-bold mb-2">Get Notifications</h3>
              <p className="text-white/90 text-sm">Receive alerts about new tournaments and prizes</p>
            </div>
            <div className="text-center">
              <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <i className="ri-speed-fill text-3xl"></i>
              </div>
              <h3 className="font-bold mb-2">Faster Performance</h3>
              <p className="text-white/90 text-sm">Enjoy smoother gameplay and quicker load times</p>
            </div>
          </div>
        </div>

        {/* CTA */}
        <div className="mt-12 text-center">
          <Link 
            to="/signup"
            className="inline-block bg-gradient-to-r from-blue-600 to-blue-700 text-white px-10 py-5 rounded-xl font-bold text-xl hover:shadow-2xl transition-all whitespace-nowrap"
          >
            Get Started Now
          </Link>
        </div>
      </div>
    </div>
  );
}
