import { Link, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';

export default function CategoriesPage() {
  const navigate = useNavigate();
  const [isDemoMode, setIsDemoMode] = useState(false);

  const categories = [
    { 
      name: 'General Knowledge', 
      icon: 'ri-lightbulb-line', 
      color: 'from-blue-500 to-blue-600',
      quizzes: 45,
      players: 1234
    },
    { 
      name: 'Sports', 
      icon: 'ri-football-line', 
      color: 'from-green-500 to-green-600',
      quizzes: 32,
      players: 892
    },
    { 
      name: 'Entertainment', 
      icon: 'ri-movie-line', 
      color: 'from-purple-500 to-purple-600',
      quizzes: 38,
      players: 1567
    },
    { 
      name: 'Science', 
      icon: 'ri-flask-line', 
      color: 'from-teal-500 to-teal-600',
      quizzes: 28,
      players: 654
    },
    { 
      name: 'History', 
      icon: 'ri-book-line', 
      color: 'from-orange-500 to-orange-600',
      quizzes: 25,
      players: 543
    },
    { 
      name: 'Geography', 
      icon: 'ri-earth-line', 
      color: 'from-cyan-500 to-cyan-600',
      quizzes: 30,
      players: 789
    },
    { 
      name: 'Technology', 
      icon: 'ri-computer-line', 
      color: 'from-indigo-500 to-indigo-600',
      quizzes: 35,
      players: 1123
    },
    { 
      name: 'Music', 
      icon: 'ri-music-line', 
      color: 'from-pink-500 to-pink-600',
      quizzes: 22,
      players: 678
    },
    { 
      name: 'Food & Drink', 
      icon: 'ri-restaurant-line', 
      color: 'from-yellow-500 to-yellow-600',
      quizzes: 18,
      players: 456
    },
    { 
      name: 'Art & Literature', 
      icon: 'ri-palette-line', 
      color: 'from-red-500 to-red-600',
      quizzes: 20,
      players: 534
    },
    { 
      name: 'Business', 
      icon: 'ri-briefcase-line', 
      color: 'from-gray-600 to-gray-700',
      quizzes: 15,
      players: 345
    },
    { 
      name: 'Nature', 
      icon: 'ri-leaf-line', 
      color: 'from-lime-500 to-lime-600',
      quizzes: 24,
      players: 612
    }
  ];

  const handleCategoryClick = (e: React.MouseEvent, demo: boolean = false) => {
    e.preventDefault();
    if (demo) {
      sessionStorage.setItem('demoMode', 'true');
    }
    navigate('/quiz');
  };

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#FBFDFF' }}>
      {/* Top Navigation */}
      <nav className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="flex items-center justify-between h-20">
            <Link to="/" className="flex items-center gap-3">
              <div className="w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center">
                <i className="ri-money-dollar-circle-fill text-2xl text-white"></i>
              </div>
              <span className="text-2xl font-bold text-gray-900">Winwise</span>
            </Link>
            <Link to="/dashboard" className="flex items-center gap-2 text-gray-700 hover:text-blue-600 transition-colors cursor-pointer">
              <i className="ri-arrow-left-line text-xl"></i>
              <span className="font-medium">Back to Dashboard</span>
            </Link>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-6 lg:px-8 py-12">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">Quiz Categories</h1>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto">
            Choose your favorite category and start winning cash prizes
          </p>
        </div>

        {/* Categories Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {categories.map((category, index) => (
            <div
              key={index}
              onClick={(e) => handleCategoryClick(e, false)}
              className="group bg-white rounded-2xl border border-gray-200 overflow-hidden hover:shadow-xl transition-all cursor-pointer"
            >
              {/* Gradient Header */}
              <div className={`bg-gradient-to-br ${category.color} p-8 relative overflow-hidden`}>
                <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16"></div>
                <div className="absolute bottom-0 left-0 w-24 h-24 bg-white/10 rounded-full -ml-12 -mb-12"></div>
                <div className="relative">
                  <div className="w-16 h-16 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center mb-4">
                    <i className={`${category.icon} text-4xl text-white`}></i>
                  </div>
                  <h3 className="text-2xl font-bold text-white">{category.name}</h3>
                </div>
              </div>

              {/* Content */}
              <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2 text-gray-600">
                    <i className="ri-file-list-line"></i>
                    <span className="text-sm font-medium">{category.quizzes} Quizzes</span>
                  </div>
                  <div className="flex items-center gap-2 text-gray-600">
                    <i className="ri-user-line"></i>
                    <span className="text-sm font-medium">{category.players} Players</span>
                  </div>
                </div>
                <button className="w-full bg-blue-600 text-white px-6 py-3 rounded-xl font-semibold group-hover:bg-blue-700 transition-colors whitespace-nowrap">
                  Start Quiz
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Bottom CTA */}
        <div className="mt-16 bg-gradient-to-r from-blue-600 to-blue-700 rounded-3xl p-12 text-center">
          <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
            Can't find your category?
          </h2>
          <p className="text-xl text-white/90 mb-8 max-w-2xl mx-auto">
            We're constantly adding new categories. Suggest one and get notified when it's available!
          </p>
          <button className="bg-white text-blue-600 px-8 py-4 rounded-full font-bold text-lg hover:bg-gray-100 transition-colors cursor-pointer whitespace-nowrap">
            Suggest a Category
          </button>
        </div>
      </div>
    </div>
  );
}
