interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  icon?: string;
  iconColor?: string;
  maxWidth?: string;
}

export default function Modal({ 
  isOpen, 
  onClose, 
  title, 
  children, 
  icon = 'ri-information-line',
  iconColor = 'text-blue-600',
  maxWidth = 'max-w-md'
}: ModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className={`bg-white rounded-3xl shadow-2xl ${maxWidth} w-full p-8 border-2 border-gray-100`}>
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <div className={`w-12 h-12 bg-${iconColor.split('-')[1]}-100 rounded-full flex items-center justify-center`}>
              <i className={`${icon} text-2xl ${iconColor}`}></i>
            </div>
            <h2 className="text-2xl font-bold text-gray-900">{title}</h2>
          </div>
          <button
            onClick={onClose}
            className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center hover:bg-gray-200 transition-colors cursor-pointer"
          >
            <i className="ri-close-line text-xl text-gray-600"></i>
          </button>
        </div>
        <div>{children}</div>
      </div>
    </div>
  );
}

interface ConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  confirmColor?: string;
  icon?: string;
  iconColor?: string;
}

export function ConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  confirmColor = 'blue',
  icon = 'ri-question-line',
  iconColor = 'text-blue-600'
}: ConfirmModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-8 border-2 border-gray-100">
        <div className="text-center mb-6">
          <div className={`w-16 h-16 bg-${iconColor.split('-')[1]}-100 rounded-full flex items-center justify-center mx-auto mb-4`}>
            <i className={`${icon} text-3xl ${iconColor}`}></i>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-3">{title}</h2>
          <p className="text-gray-600 leading-relaxed">{message}</p>
        </div>
        
        <div className="flex gap-3">
          <button
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className={`flex-1 bg-gradient-to-r from-${confirmColor}-600 to-${confirmColor}-700 text-white px-6 py-3 rounded-xl font-bold hover:shadow-xl transition-all cursor-pointer whitespace-nowrap`}
          >
            {confirmText}
          </button>
          <button
            onClick={onClose}
            className="flex-1 bg-gray-200 text-gray-700 px-6 py-3 rounded-xl font-bold hover:bg-gray-300 transition-all cursor-pointer whitespace-nowrap"
          >
            {cancelText}
          </button>
        </div>
      </div>
    </div>
  );
}

interface AlertModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  message: string;
  type?: 'success' | 'error' | 'warning' | 'info';
  buttonText?: string;
}

export function AlertModal({
  isOpen,
  onClose,
  title,
  message,
  type = 'info',
  buttonText = 'OK'
}: AlertModalProps) {
  if (!isOpen) return null;

  const config = {
    success: {
      icon: 'ri-checkbox-circle-fill',
      iconColor: 'text-green-600',
      bgColor: 'bg-green-100',
      buttonColor: 'green'
    },
    error: {
      icon: 'ri-close-circle-fill',
      iconColor: 'text-red-600',
      bgColor: 'bg-red-100',
      buttonColor: 'red'
    },
    warning: {
      icon: 'ri-alert-fill',
      iconColor: 'text-yellow-600',
      bgColor: 'bg-yellow-100',
      buttonColor: 'yellow'
    },
    info: {
      icon: 'ri-information-fill',
      iconColor: 'text-blue-600',
      bgColor: 'bg-blue-100',
      buttonColor: 'blue'
    }
  };

  const { icon, iconColor, bgColor, buttonColor } = config[type];

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-8 border-2 border-gray-100">
        <div className="text-center mb-6">
          <div className={`w-16 h-16 ${bgColor} rounded-full flex items-center justify-center mx-auto mb-4`}>
            <i className={`${icon} text-3xl ${iconColor}`}></i>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-3">{title}</h2>
          <p className="text-gray-600 leading-relaxed whitespace-pre-line">{message}</p>
        </div>
        
        <button
          onClick={onClose}
          className={`w-full bg-gradient-to-r from-${buttonColor}-600 to-${buttonColor}-700 text-white px-6 py-3 rounded-xl font-bold hover:shadow-xl transition-all cursor-pointer whitespace-nowrap`}
        >
          {buttonText}
        </button>
      </div>
    </div>
  );
}
