import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0F6B50] px-3 py-1.5 text-xs sm:text-sm font-bold text-white transition-colors hover:bg-[#0B5640] whitespace-nowrap shrink-0"
      >
        <Download className="h-4 w-4" aria-hidden="true" />
        <span>تثبيت التطبيق</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#132A24]/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E6DEC8] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Smartphone className="h-6 w-6 text-[#0F6B50]" aria-hidden="true" />
                <h3
                  id="pwa-guide-title"
                  className="text-lg font-extrabold text-[#132A24]"
                >
                  تثبيت «صوّب» كتطبيق على الهاتف
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="إغلاق"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#52655E] hover:bg-[#FAF7F0]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {isIOS ? (
              <div className="mt-4 space-y-2 rounded-xl border border-[#EFE8D8] bg-[#FAF7F0] p-4 text-sm text-[#3D524B]">
                <p className="font-bold text-[#132A24]">على هواتف آيفون وآيباد (Safari):</p>
                <p>١. اضغط على زر <strong>المشاركة</strong> في أسفل المتصفح.</p>
                <p>٢. اختر <strong>إضافة إلى الشاشة الرئيسية</strong> ثم اضغط إضافة.</p>
              </div>
            ) : (
              <div className="mt-4 space-y-3 rounded-xl border border-[#EFE8D8] bg-[#FAF7F0] p-4 text-sm text-[#3D524B]">
                <div>
                  <p className="font-bold text-[#132A24]">١. التثبيت المباشر على أندرويد (Chrome):</p>
                  <p className="mt-1">
                    افتح رابط التطبيق في متصفح Chrome على هاتفك، ثم اضغط قائمة النقاط الثلاث <strong>⋮</strong> واختر <strong>تثبيت التطبيق</strong> أو <strong>الإضافة إلى الشاشة الرئيسية</strong>.
                  </p>
                </div>
                <div className="pt-2 border-t border-[#E6DEC8]">
                  <p className="font-bold text-[#132A24]">٢. لتحميل ملف APK جاهز:</p>
                  <p className="mt-1">
                    بعد نشر التطبيق، انسخ رابط التطبيق وضعه في موقع <strong>PWABuilder.com</strong> لتحميل حزمة أندرويد (APK) وتثبيتها أو رفعها على متجر Google Play.
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full min-h-[44px] rounded-xl bg-[#0F6B50] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#0B5640]"
            >
              فهمت
            </button>
          </div>
        </div>
      )}
    </>
  );
};
