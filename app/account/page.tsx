"use client"

import React, { useState, useEffect } from 'react';
import { User, Mail, Lock, Camera, Save, Eye, EyeOff } from 'lucide-react';
import Navbar from '../../components/Navbar';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';

export default function AccountPage() {
    const { data: session, status, update } = useSession();
    const router = useRouter();

    const [formData, setFormData] = useState({
        name: '',
        email: '',
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
    });

    const [showPasswords, setShowPasswords] = useState(false);
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
    const [avatarPreview, setAvatarPreview] = useState<string | null>(null);

    useEffect(() => {
        if (status === 'unauthenticated') {
            router.push('/auth');
        } else if (session?.user) {
            setFormData(prev => ({
                ...prev,
                name: session.user.name || '',
                email: session.user.email || '',
            }));
            setAvatarPreview(session.user.image || null);
        }
    }, [status, session]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value,
        });
    };

    const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Validate file type
        const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png'];
        if (!allowedTypes.includes(file.type.toLowerCase())) {
            setMessage({ type: 'error', text: 'Invalid file type. Only JPEG and PNG are allowed.' });
            e.target.value = ''; // Clear input
            return;
        }

        // Validate file size (max 5MB)
        if (file.size > 5 * 1024 * 1024) {
            setMessage({ type: 'error', text: 'Image must be less than 5MB' });
            e.target.value = ''; // Clear input
            return;
        }

        // Temporary preview while uploading (shows instantly)
        const reader = new FileReader();
        reader.onloadend = () => {
            setAvatarPreview(reader.result as string); // Base64 preview for UX only
        };
        reader.readAsDataURL(file);

        setLoading(true);
        const formData = new FormData();
        formData.append('file', file);

        try {
            const response = await fetch('/api/user/upload-avatar', {
                method: 'POST',
                body: formData,
            });

            if (response.ok) {
                const data = await response.json();

                // ✅ Use the returned URL (e.g. "/uploads/123.png")
                setAvatarPreview(data.image);

                // ✅ Refresh the session to pull new image URL into `session.user.image`
                await update();

                setMessage({ type: 'success', text: 'Profile picture updated!' });
            } else {
                const error = await response.text();
                setMessage({ type: 'error', text: error || 'Failed to upload image' });
                setAvatarPreview(session?.user?.image || null); // Reset to old image
            }
        } catch (error) {
            console.error('Avatar upload failed', error);
            setMessage({ type: 'error', text: 'Failed to upload image' });
            setAvatarPreview(session?.user?.image || null);
        } finally {
            setLoading(false);
            e.target.value = ''; // Reset file input
        }
    };


    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setMessage(null);

        // Validate password change
        if (formData.newPassword) {
            if (!formData.currentPassword) {
                setMessage({ type: 'error', text: 'Current password is required to set a new password' });
                return;
            }
            if (formData.newPassword.length < 6) {
                setMessage({ type: 'error', text: 'New password must be at least 6 characters' });
                return;
            }
            if (formData.newPassword !== formData.confirmPassword) {
                setMessage({ type: 'error', text: 'New passwords do not match' });
                return;
            }
        }

        setLoading(true);

        try {
            const response = await fetch('/api/user/update', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    name: formData.name,
                    email: formData.email,
                    currentPassword: formData.currentPassword || undefined,
                    newPassword: formData.newPassword || undefined,
                }),
            });

            if (response.ok) {
                await update(); // Refresh session
                setMessage({ type: 'success', text: 'Account updated successfully!' });
                setFormData(prev => ({
                    ...prev,
                    currentPassword: '',
                    newPassword: '',
                    confirmPassword: '',
                }));
            } else {
                const error = await response.text();
                setMessage({ type: 'error', text: error || 'Failed to update account' });
            }
        } catch (error) {
            setMessage({ type: 'error', text: 'Failed to update account' });
        } finally {
            setLoading(false);
        }
    };

    if (status === 'loading') {
        return (
            <div className="min-h-screen bg-gradient-to-br from-slate-900 via-green-900 to-slate-900">
                <Navbar activePage="account" />
                <div className="flex items-center justify-center min-h-[60vh]">
                    <div className="inline-block animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-green-500"></div>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-900 via-green-900 to-slate-900">
            <Navbar activePage="account" />

            <div className="max-w-3xl mx-auto px-6 pt-12 pb-8">
                <div className="mb-8 text-center">
                    <h1 className="text-5xl font-bold text-white mb-2">Account Settings</h1>
                    <p className="text-white/70 text-lg">Manage your profile and account preferences</p>
                </div>

                <div className="bg-white/10 backdrop-blur-lg border border-white/20 rounded-3xl p-8">
                    {/* Profile Picture Section */}
                    <div className="flex flex-col items-center mb-8 pb-8 border-b border-white/20">
                        <div className="relative">
                            {avatarPreview ? (
                                <img
                                    src={avatarPreview}
                                    alt="Profile"
                                    className="w-32 h-32 rounded-full object-cover border-4 border-green-500"
                                />
                            ) : (
                                <div className="w-32 h-32 bg-gradient-to-br from-green-500 to-emerald-500 rounded-full flex items-center justify-center">
                                    <User className="w-16 h-16 text-white" />
                                </div>
                            )}
                            <label
                                htmlFor="avatar-upload"
                                className="absolute bottom-0 right-0 bg-green-500 hover:bg-green-600 text-white p-3 rounded-full cursor-pointer transition shadow-lg"
                            >
                                <Camera className="w-5 h-5" />
                                <input
                                    id="avatar-upload"
                                    type="file"
                                    accept="image/jpeg,image/jpg,image/png"
                                    onChange={handleAvatarChange}
                                    className="hidden"
                                />
                            </label>
                        </div>
                        <p className="text-white/60 text-sm mt-4">
                            Click the camera icon to change your profile picture (JPEG or PNG only, max 5MB)
                        </p>
                    </div>

                    {/* Message */}
                    {message && (
                        <div className={`mb-6 p-4 rounded-xl ${message.type === 'success'
                            ? 'bg-green-500/20 border border-green-500/50 text-green-200'
                            : 'bg-red-500/20 border border-red-500/50 text-red-200'
                            }`}>
                            {message.text}
                        </div>
                    )}

                    {/* Form */}
                    <div className="space-y-6">
                        {/* Name */}
                        <div>
                            <label className="block text-white/80 text-sm font-medium mb-2">
                                Name
                            </label>
                            <div className="relative">
                                <User className="absolute left-4 top-1/2 transform -translate-y-1/2 text-white/50 w-5 h-5" />
                                <input
                                    type="text"
                                    name="name"
                                    value={formData.name}
                                    onChange={handleChange}
                                    className="w-full pl-12 pr-4 py-3 bg-white/5 border border-white/20 rounded-xl text-white placeholder-white/50 focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/50 transition"
                                />
                            </div>
                        </div>

                        {/* Email */}
                        <div>
                            <label className="block text-white/80 text-sm font-medium mb-2">
                                Email Address
                            </label>
                            <div className="relative">
                                <Mail className="absolute left-4 top-1/2 transform -translate-y-1/2 text-white/50 w-5 h-5" />
                                <input
                                    type="email"
                                    name="email"
                                    value={formData.email}
                                    onChange={handleChange}
                                    className="w-full pl-12 pr-4 py-3 bg-white/5 border border-white/20 rounded-xl text-white placeholder-white/50 focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/50 transition"
                                />
                            </div>
                        </div>

                        {/* Password Change Section */}
                        <div className="pt-6 border-t border-white/20">
                            <h3 className="text-xl font-semibold text-white mb-4">Change Password</h3>
                            <p className="text-white/60 text-sm mb-4">Leave blank if you don't want to change your password</p>

                            <div className="space-y-4">
                                {/* Current Password */}
                                <div>
                                    <label className="block text-white/80 text-sm font-medium mb-2">
                                        Current Password
                                    </label>
                                    <div className="relative">
                                        <Lock className="absolute left-4 top-1/2 transform -translate-y-1/2 text-white/50 w-5 h-5" />
                                        <input
                                            type={showPasswords ? 'text' : 'password'}
                                            name="currentPassword"
                                            value={formData.currentPassword}
                                            onChange={handleChange}
                                            placeholder="Enter current password"
                                            className="w-full pl-12 pr-12 py-3 bg-white/5 border border-white/20 rounded-xl text-white placeholder-white/50 focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/50 transition"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPasswords(!showPasswords)}
                                            className="absolute right-4 top-1/2 transform -translate-y-1/2 text-white/50 hover:text-white transition"
                                        >
                                            {showPasswords ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                                        </button>
                                    </div>
                                </div>

                                {/* New Password */}
                                <div>
                                    <label className="block text-white/80 text-sm font-medium mb-2">
                                        New Password
                                    </label>
                                    <div className="relative">
                                        <Lock className="absolute left-4 top-1/2 transform -translate-y-1/2 text-white/50 w-5 h-5" />
                                        <input
                                            type={showPasswords ? 'text' : 'password'}
                                            name="newPassword"
                                            value={formData.newPassword}
                                            onChange={handleChange}
                                            placeholder="Enter new password"
                                            className="w-full pl-12 pr-4 py-3 bg-white/5 border border-white/20 rounded-xl text-white placeholder-white/50 focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/50 transition"
                                        />
                                    </div>
                                </div>

                                {/* Confirm New Password */}
                                <div>
                                    <label className="block text-white/80 text-sm font-medium mb-2">
                                        Confirm New Password
                                    </label>
                                    <div className="relative">
                                        <Lock className="absolute left-4 top-1/2 transform -translate-y-1/2 text-white/50 w-5 h-5" />
                                        <input
                                            type={showPasswords ? 'text' : 'password'}
                                            name="confirmPassword"
                                            value={formData.confirmPassword}
                                            onChange={handleChange}
                                            placeholder="Confirm new password"
                                            className="w-full pl-12 pr-4 py-3 bg-white/5 border border-white/20 rounded-xl text-white placeholder-white/50 focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/50 transition"
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Save Button */}
                        <button
                            onClick={handleSubmit}
                            disabled={loading}
                            className={`w-full py-3 rounded-xl font-semibold transition flex items-center justify-center space-x-2 ${loading
                                ? 'bg-white/10 text-white/40 cursor-not-allowed'
                                : 'bg-gradient-to-r from-green-500 to-emerald-500 text-white hover:shadow-lg hover:shadow-green-500/50'
                                }`}
                        >
                            {loading ? (
                                <>
                                    <div className="w-5 h-5 border-t-2 border-b-2 border-white rounded-full animate-spin"></div>
                                    <span>Saving...</span>
                                </>
                            ) : (
                                <>
                                    <Save className="w-5 h-5" />
                                    <span>Save Changes</span>
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}