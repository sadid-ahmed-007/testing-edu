import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';


// Pages
import Login from './pages/Login';
import StudentDashboard from './pages/StudentDashboard';
import InstitutionDashboard from './pages/InstitutionDashboard';
import Home from './pages/Home';           // <--- New
import VerifyResult from './pages/VerifyResult'; // <--- New
import Register from './pages/Register';
import AdminDashboard from './pages/AdminDashboard';
import InstitutionStudents from './pages/InstitutionStudents';
import IssueCertificate from './pages/IssueCertificate';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import VerifyEmail from './pages/VerifyEmail';
import InstitutionPrograms from './pages/InstitutionPrograms';
import InstitutionIssues from './pages/InstitutionIssues';
import VerifyPortal from './pages/VerifyPortal';
import InstitutionProfile from './pages/InstitutionProfile';

function App() {
  return (
    <Router>
      <AuthProvider>
        <div className="app-container">
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<Home />} />
            <Route path="/verify" element={<VerifyPortal />} />
            <Route path="/verify/:hash" element={<VerifyResult />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/verify-email" element={<VerifyEmail />} />
            <Route path="/admin-dashboard" element={<AdminDashboard />} />
            {/* Protected Routes (In a real app, we would wrap these in a <ProtectedRoute>) */}
            <Route path="/student-dashboard" element={<StudentDashboard />} />
            <Route path="/institution-dashboard" element={<InstitutionDashboard />} />
            <Route path="/institution-students" element={<InstitutionStudents />} />
            <Route path="/issue-certificate" element={<IssueCertificate />} />
            <Route path="/institution-programs" element={<InstitutionPrograms />} />
            <Route path="/institution-issues" element={<InstitutionIssues />} />
            <Route path="/institution-profile" element={<InstitutionProfile />} />
          </Routes>
          <ToastContainer />
        </div>
      </AuthProvider>
    </Router>
  );
}

export default App;
