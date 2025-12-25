import { useState, useEffect } from 'react';
import { supabase } from '../../../lib/supabase';
import { AlertModal, ConfirmModal } from '../../../components/Modal';

interface TournamentQuestionsModalProps {
  tournament: any;
  onClose: () => void;
}

export default function TournamentQuestionsModal({ tournament, onClose }: TournamentQuestionsModalProps) {
  const [questions, setQuestions] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<any>(null);
  const [isSaving, setIsSaving] = useState(false);
  
  // Form state for Trivia
  const [questionText, setQuestionText] = useState('');
  const [optionA, setOptionA] = useState('');
  const [optionB, setOptionB] = useState('');
  const [optionC, setOptionC] = useState('');
  const [optionD, setOptionD] = useState('');
  const [correctAnswer, setCorrectAnswer] = useState('');
  const [hint, setHint] = useState('');
  
  // Form state for Word Puzzle
  const [wordToSolve, setWordToSolve] = useState('');

  // Tournament settings
  const [timePerQuestion, setTimePerQuestion] = useState(tournament.time_per_question || 30);
  const [totalQuestions, setTotalQuestions] = useState(tournament.total_questions || 10);
  const [isUpdatingSettings, setIsUpdatingSettings] = useState(false);

  const isTrivia = tournament.game_type === 'trivia';
  const isWordPuzzle = tournament.game_type === 'word_puzzle';

  const [alertModal, setAlertModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    type: 'success' | 'error' | 'warning' | 'info';
  }>({
    isOpen: false,
    title: '',
    message: '',
    type: 'info'
  });

  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {}
  });

  const showAlert = (title: string, message: string, type: 'success' | 'error' | 'warning' | 'info' = 'info') => {
    setAlertModal({ isOpen: true, title, message, type });
  };

  const showConfirm = (title: string, message: string, onConfirm: () => void) => {
    setConfirmModal({ isOpen: true, title, message, onConfirm });
  };

  useEffect(() => {
    loadQuestions();
  }, [tournament.id]);

  const loadQuestions = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('tournament_questions')
        .select('*')
        .eq('tournament_id', tournament.id)
        .order('created_at', { ascending: true });

      if (error) throw error;
      setQuestions(data || []);
    } catch (error) {
      console.error('Error loading questions:', error);
      showAlert('Error', 'Failed to load questions', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const updateTournamentSettings = async () => {
    setIsUpdatingSettings(true);
    try {
      const { error } = await supabase
        .from('tournaments')
        .update({
          time_per_question: timePerQuestion,
          total_questions: totalQuestions
        })
        .eq('id', tournament.id);

      if (error) throw error;
      showAlert('Success', 'Tournament settings updated successfully!', 'success');
    } catch (error) {
      console.error('Error updating settings:', error);
      showAlert('Error', 'Failed to update settings', 'error');
    } finally {
      setIsUpdatingSettings(false);
    }
  };

  const handleSaveQuestion = async () => {
    if (!validateQuestion()) return;

    setIsSaving(true);
    try {
      if (isTrivia) {
        // Validate trivia question
        if (!questionText.trim() || !optionA || !optionB || !optionC || !optionD || !correctAnswer) {
          showAlert('Missing Fields', 'Please fill in all fields for trivia question', 'error');
          setIsSaving(false);
          return;
        }

        if (!['A', 'B', 'C', 'D'].includes(correctAnswer.toUpperCase())) {
          showAlert('Invalid Answer', 'Correct answer must be A, B, C, or D', 'error');
          setIsSaving(false);
          return;
        }

        const questionData = {
          tournament_id: tournament.id,
          question: questionText, // ✅ Fixed: Use 'question' instead of 'question_text'
          question_type: 'multiple_choice',
          options: {
            A: optionA,
            B: optionB,
            C: optionC,
            D: optionD
          },
          correct_answer: correctAnswer.toUpperCase(),
          hint: hint || null
        };

        if (editingQuestion) {
          const { error } = await supabase
            .from('tournament_questions')
            .update(questionData)
            .eq('id', editingQuestion.id);

          if (error) throw error;
          showAlert('Success', 'Question updated successfully!', 'success');
        } else {
          const { error } = await supabase
            .from('tournament_questions')
            .insert(questionData);

          if (error) throw error;
          showAlert('Success', 'Question added successfully!', 'success');
        }
      } else if (isWordPuzzle) {
        // Validate word puzzle
        if (!wordToSolve.trim()) {
          showAlert('Missing Word', 'Please enter a word to solve', 'error');
          setIsSaving(false);
          return;
        }

        if (wordToSolve.length < 3 || wordToSolve.length > 15) {
          showAlert('Invalid Length', 'Word must be between 3 and 15 characters', 'error');
          setIsSaving(false);
          return;
        }

        // Scramble the word
        const scrambledWord = wordToSolve.toUpperCase().split('').sort(() => Math.random() - 0.5).join('');

        const questionData = {
          tournament_id: tournament.id,
          question: `Unscramble: ${scrambledWord}`, // ✅ Fixed: Use 'question' instead of 'question_text'
          question_type: 'word_puzzle',
          word_to_solve: wordToSolve.toUpperCase(),
          correct_answer: wordToSolve.toUpperCase(),
          hint: hint || null
        };

        if (editingQuestion) {
          const { error } = await supabase
            .from('tournament_questions')
            .update(questionData)
            .eq('id', editingQuestion.id);

          if (error) throw error;
          showAlert('Success', 'Word puzzle updated successfully!', 'success');
        } else {
          const { error } = await supabase
            .from('tournament_questions')
            .insert(questionData);

          if (error) throw error;
          showAlert('Success', 'Word puzzle added successfully!', 'success');
        }
      }

      resetForm();
      await loadQuestions();
    } catch (error) {
      console.error('Error saving question:', error);
      showAlert('Error', 'Failed to save question', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleEditQuestion = (question: any) => {
    setEditingQuestion(question);
    
    if (isTrivia) {
      setQuestionText(question.question || question.question_text || ''); // ✅ Fixed: Handle both field names
      setCorrectAnswer(question.correct_answer);
      setHint(question.hint || '');

      if (question.options) {
        setOptionA(question.options.A || '');
        setOptionB(question.options.B || '');
        setOptionC(question.options.C || '');
        setOptionD(question.options.D || '');
      }
    } else if (isWordPuzzle) {
      setWordToSolve(question.word_to_solve || question.correct_answer);
      setHint(question.hint || '');
    }
  };

  const handleDeleteQuestion = async (questionId: string) => {
    showConfirm(
      'Delete Question',
      'Are you sure you want to delete this question?',
      async () => {
        try {
          const { error } = await supabase
            .from('tournament_questions')
            .delete()
            .eq('id', questionId);

          if (error) throw error;
          showAlert('Success', 'Question deleted successfully!', 'success');
          await loadQuestions();
        } catch (error) {
          console.error('Error deleting question:', error);
          showAlert('Error', 'Failed to delete question', 'error');
        }
      }
    );
  };

  const resetForm = () => {
    setEditingQuestion(null);
    setQuestionText('');
    setOptionA('');
    setOptionB('');
    setOptionC('');
    setOptionD('');
    setCorrectAnswer('');
    setHint('');
    setWordToSolve('');
  };

  return (
    <>
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-2xl max-w-5xl w-full max-h-[90vh] overflow-y-auto">
          <div className="sticky top-0 bg-white border-b border-gray-200 p-6 flex items-center justify-between">
            <div>
              <h3 className="text-2xl font-bold text-gray-900">Manage Tournament Questions</h3>
              <p className="text-sm text-gray-600 mt-1">
                {tournament.title} - {questions.length} questions
              </p>
            </div>
            <button
              onClick={() => {
                resetForm();
                onClose();
              }}
              className="w-10 h-10 bg-gray-100 text-gray-600 rounded-full hover:bg-gray-200 transition-colors flex items-center justify-center cursor-pointer"
            >
              <i className="ri-close-line text-xl"></i>
            </button>
          </div>

          <div className="p-6">
            {/* Tournament Settings */}
            <div className="bg-gradient-to-r from-purple-50 to-pink-50 border-2 border-purple-200 rounded-xl p-6 mb-6">
              <h4 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                <i className="ri-settings-3-line text-purple-600"></i>
                Tournament Settings
              </h4>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Time Per Question (seconds)
                  </label>
                  <input
                    type="number"
                    value={timePerQuestion}
                    onChange={(e) => setTimePerQuestion(parseInt(e.target.value) || 30)}
                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-purple-500 focus:outline-none transition-colors text-gray-900"
                    min="10"
                    max="120"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Total Questions to Answer
                  </label>
                  <input
                    type="number"
                    value={totalQuestions}
                    onChange={(e) => setTotalQuestions(parseInt(e.target.value) || 10)}
                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-purple-500 focus:outline-none transition-colors text-gray-900"
                    min="5"
                    max="50"
                  />
                </div>
              </div>

              <button
                onClick={updateTournamentSettings}
                disabled={isUpdatingSettings}
                className="mt-4 bg-purple-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-purple-700 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                {isUpdatingSettings ? 'Saving...' : 'Save Settings'}
              </button>
            </div>

            {/* Add/Edit Question Form */}
            <div className="bg-blue-50 border-2 border-blue-200 rounded-xl p-6 mb-6">
              <h4 className="text-lg font-bold text-gray-900 mb-4">
                {editingQuestion ? 'Edit Question' : 'Add New Question'}
              </h4>

              {isTrivia && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Question Text *</label>
                    <textarea
                      value={questionText}
                      onChange={(e) => setQuestionText(e.target.value)}
                      className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-colors text-gray-900"
                      rows={3}
                      placeholder="Enter your trivia question here..."
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">Option A *</label>
                      <input
                        type="text"
                        value={optionA}
                        onChange={(e) => setOptionA(e.target.value)}
                        className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-colors text-gray-900"
                        placeholder="First option"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">Option B *</label>
                      <input
                        type="text"
                        value={optionB}
                        onChange={(e) => setOptionB(e.target.value)}
                        className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-colors text-gray-900"
                        placeholder="Second option"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">Option C *</label>
                      <input
                        type="text"
                        value={optionC}
                        onChange={(e) => setOptionC(e.target.value)}
                        className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-colors text-gray-900"
                        placeholder="Third option"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">Option D *</label>
                      <input
                        type="text"
                        value={optionD}
                        onChange={(e) => setOptionD(e.target.value)}
                        className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-colors text-gray-900"
                        placeholder="Fourth option"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">
                        Correct Answer * (A, B, C, or D)
                      </label>
                      <input
                        type="text"
                        value={correctAnswer}
                        onChange={(e) => setCorrectAnswer(e.target.value.toUpperCase())}
                        className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-colors text-gray-900"
                        placeholder="Enter A, B, C, or D"
                        maxLength={1}
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">Hint (Optional)</label>
                      <input
                        type="text"
                        value={hint}
                        onChange={(e) => setHint(e.target.value)}
                        className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-colors text-gray-900"
                        placeholder="Helpful hint for players"
                      />
                    </div>
                  </div>
                </div>
              )}

              {isWordPuzzle && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Word to Solve * (3-15 characters)
                    </label>
                    <input
                      type="text"
                      value={wordToSolve}
                      onChange={(e) => setWordToSolve(e.target.value.toUpperCase())}
                      className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-colors text-gray-900 text-2xl font-bold tracking-wider"
                      placeholder="Enter word (e.g., CHAMPION)"
                      maxLength={15}
                    />
                    <p className="text-sm text-gray-600 mt-2">
                      The word will be automatically scrambled for players
                    </p>
                  </div>
                </div>
              )}

              <div className="flex gap-3 mt-6">
                <button
                  onClick={handleSaveQuestion}
                  disabled={isSaving}
                  className="flex-1 bg-gradient-to-r from-blue-600 to-blue-700 text-white px-6 py-3 rounded-xl font-bold hover:shadow-xl transition-all cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  <i className={`${editingQuestion ? 'ri-save-line' : 'ri-add-line'} mr-2`}></i>
                  {isSaving ? 'Saving...' : (editingQuestion ? 'Update Question' : 'Add Question')}
                </button>
                {editingQuestion && (
                  <button
                    onClick={resetForm}
                    disabled={isSaving}
                    className="px-6 py-3 bg-gray-200 text-gray-700 rounded-xl font-bold hover:bg-gray-300 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>
            </div>

            {/* Questions List */}
            <div>
              <h4 className="text-lg font-bold text-gray-900 mb-4">
                Existing Questions ({questions.length})
              </h4>
              
              {isLoading ? (
                <div className="text-center py-12">
                  <i className="ri-loader-4-line text-4xl text-blue-600 animate-spin"></i>
                  <p className="text-gray-600 mt-4">Loading questions...</p>
                </div>
              ) : questions.length === 0 ? (
                <div className="text-center py-12 bg-gray-50 rounded-xl">
                  <i className="ri-question-line text-5xl text-gray-300 mb-4"></i>
                  <p className="text-gray-500">No questions added yet</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {questions.map((question, index) => (
                    <div key={question.id} className="bg-white border-2 border-gray-200 rounded-xl p-4 hover:border-blue-500 transition-colors">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <span className="bg-blue-100 text-blue-600 px-3 py-1 rounded-full text-xs font-bold">
                              Q{index + 1}
                            </span>
                            {question.question_type === 'word_puzzle' && (
                              <span className="bg-green-100 text-green-600 px-3 py-1 rounded-full text-xs font-bold">
                                Word Puzzle
                              </span>
                            )}
                          </div>
                          
                          {isTrivia && (
                            <>
                              <p className="text-gray-900 font-semibold mb-2">{question.question || question.question_text}</p>
                              
                              {question.options && (
                                <div className="grid grid-cols-2 gap-2 mt-3">
                                  {Object.entries(question.options).map(([key, value]) => (
                                    <div
                                      key={key}
                                      className={`px-3 py-2 rounded-lg text-sm ${
                                        key === question.correct_answer
                                          ? 'bg-green-100 text-green-700 font-semibold border-2 border-green-500'
                                          : 'bg-gray-50 text-gray-700'
                                      }`}
                                    >
                                      <span className="font-bold">{key}:</span> {value as string}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </>
                          )}

                          {isWordPuzzle && (
                            <>
                              <p className="text-gray-900 font-semibold mb-2">{question.question || question.question_text}</p>
                              <div className="bg-green-100 border-2 border-green-500 rounded-lg px-4 py-3 mt-3">
                                <div className="text-sm text-gray-600 mb-1">Answer:</div>
                                <div className="text-2xl font-bold text-green-700 tracking-wider">
                                  {question.word_to_solve || question.correct_answer}
                                </div>
                              </div>
                            </>
                          )}
                          
                          {question.hint && (
                            <div className="mt-2 text-sm text-gray-600 bg-yellow-50 border border-yellow-200 rounded-lg px-3 py-2">
                              <i className="ri-lightbulb-line text-yellow-600 mr-1"></i>
                              Hint: <span className="font-semibold">{question.hint}</span>
                            </div>
                          )}
                        </div>

                        <div className="flex gap-2 flex-shrink-0">
                          <button
                            onClick={() => handleEditQuestion(question)}
                            className="w-9 h-9 bg-blue-100 text-blue-600 rounded-lg hover:bg-blue-200 transition-colors flex items-center justify-center cursor-pointer"
                            title="Edit Question"
                          >
                            <i className="ri-edit-line"></i>
                          </button>
                          <button
                            onClick={() => handleDeleteQuestion(question.id)}
                            className="w-9 h-9 bg-red-100 text-red-600 rounded-lg hover:bg-red-200 transition-colors flex items-center justify-center cursor-pointer"
                            title="Delete Question"
                          >
                            <i className="ri-delete-bin-line"></i>
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <AlertModal
        isOpen={alertModal.isOpen}
        onClose={() => setAlertModal({ ...alertModal, isOpen: false })}
        title={alertModal.title}
        message={alertModal.message}
        type={alertModal.type}
      />

      <ConfirmModal
        isOpen={confirmModal.isOpen}
        onClose={() => setConfirmModal({ ...confirmModal, isOpen: false })}
        onConfirm={confirmModal.onConfirm}
        title={confirmModal.title}
        message={confirmModal.message}
      />
    </>
  );
}
