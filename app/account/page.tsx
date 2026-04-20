"use client"

import React, { useState, useEffect } from 'react';
import { User, Mail, Lock, Camera, Save, Eye, EyeOff, Star, Settings } from 'lucide-react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Navbar from '../../components/Navbar';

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

    const [ratingSettings, setRatingSettings] = useState({
        scale: '5',
        precision: 'whole',
    });

    const [showPasswords, setShowPasswords] = useState(false);
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
    const [avatarPreview, setAvatarPreview] = useState<string | null>(null);

    useEffect(() => {
        if (status === 'unauthenticated') {
            router.push('/auth');
        } else if (session?.user) {
            console.log('Session data:', session.user);

            setFormData(prev => ({
                ...prev,
                name: session.user.name || '',
                email: session.user.email || '',
            }));
            setAvatarPreview(session.user.image || null);

            const newRatingSettings = {
                scale: session.user.ratingScale || '5',
                precision: session.user.ratingPrecision || 'whole',
            };
            console.log('Loading rating settings:', newRatingSettings);
            setRatingSettings(newRatingSettings);
        }
    }, [status, session, session?.user?.ratingScale, session?.user?.ratingPrecision, router]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value,
        });
    };

    const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png'];
        if (!allowedTypes.includes(file.type.toLowerCase())) {
            setMessage({ type: 'error', text: 'Invalid file type. Only JPEG and PNG are allowed.' });
            e.target.value = '';
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            setMessage({ type: 'error', text: 'Image must be less than 5MB' });
            e.target.value = '';
            return;
        }

        const reader = new FileReader();
        reader.onloadend = () => {
            setAvatarPreview(reader.result as string);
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
                setAvatarPreview(data.image);
                await update();
                setMessage({ type: 'success', text: 'Profile picture updated!' });
            } else {
                const error = await response.text();
                setMessage({ type: 'error', text: error || 'Failed to upload image' });
                setAvatarPreview(session?.user?.image || null);
            }
        } catch (error) {
            console.error('Avatar upload failed', error);
            setMessage({ type: 'error', text: 'Failed to upload image' });
            setAvatarPreview(session?.user?.image || null);
        } finally {
            setLoading(false);
            e.target.value = '';
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setMessage(null);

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
            console.log('Sending update with rating settings:', ratingSettings);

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
                    ratingScale: ratingSettings.scale,
                    ratingPrecision: ratingSettings.precision,
                }),
            });

            if (response.ok) {
                const updatedData = await response.json();
                console.log('Updated data from API:', updatedData);

                await update();

                setRatingSettings({
                    scale: updatedData.ratingScale || '5',
                    precision: updatedData.ratingPrecision || 'whole',
                });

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

    const getPreviewRating = () => {
        const max = parseInt(ratingSettings.scale);
        if (ratingSettings.precision === 'decimal') {
            return (max * 0.7).toFixed(1);
        }
        return Math.floor(max * 0.7).toString();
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
                            {/* <label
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
                            </label> */}
                        </div>
                        {/* <p className="text-white/60 text-sm mt-4">
                            Click the camera icon to change your profile picture
                        </p> */}
                    </div>

                    {message && (
                        <div className={`mb-6 p-4 rounded-xl ${message.type === 'success'
                            ? 'bg-green-500/20 border border-green-500/50 text-green-200'
                            : 'bg-red-500/20 border border-red-500/50 text-red-200'
                            }`}>
                            {message.text}
                        </div>
                    )}

                    <div className="space-y-6">
                        <div>
                            <label className="block text-white/80 text-sm font-medium mb-2">
                                Name / Username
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

                        <div className="pt-6 border-t border-white/20">
                            <div className="flex items-center space-x-2 mb-4">
                                <Settings className="w-5 h-5 text-white/80" />
                                <h3 className="text-xl font-semibold text-white">Rating Preferences</h3>
                            </div>
                            <p className="text-white/60 text-sm mb-6">Customize how you rate movies, books, and games</p>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                                <div>
                                    <label className="block text-white/80 text-sm font-medium mb-3">
                                        Rating Scale
                                    </label>
                                    <div className="space-y-2">
                                        <label className="flex items-center p-3 bg-white/5 border border-white/20 rounded-xl cursor-pointer hover:bg-white/10 transition">
                                            <input
                                                type="radio"
                                                name="scale"
                                                value="5"
                                                checked={ratingSettings.scale === '5'}
                                                onChange={(e) => setRatingSettings({ ...ratingSettings, scale: e.target.value })}
                                                className="mr-3"
                                            />
                                            <div className="flex items-center justify-between w-full">
                                                <span className="text-white">1-5 Stars</span>
                                                <div className="flex">
                                                    {[1, 2, 3, 4, 5].map(i => (
                                                        <Star key={i} className="w-4 h-4 text-yellow-400 fill-yellow-400" />
                                                    ))}
                                                </div>
                                            </div>
                                        </label>
                                        <label className="flex items-center p-3 bg-white/5 border border-white/20 rounded-xl cursor-pointer hover:bg-white/10 transition">
                                            <input
                                                type="radio"
                                                name="scale"
                                                value="10"
                                                checked={ratingSettings.scale === '10'}
                                                onChange={(e) => setRatingSettings({ ...ratingSettings, scale: e.target.value })}
                                                className="mr-3"
                                            />
                                            <div className="flex items-center justify-between w-full">
                                                <span className="text-white">1-10 Stars</span>
                                                <div className="flex">
                                                    {[1, 2, 3, 4, 5].map(i => (
                                                        <Star key={i} className="w-3 h-3 text-yellow-400 fill-yellow-400" />
                                                    ))}
                                                    <span className="text-white/50 text-xs mx-1">...</span>
                                                    {[6, 7, 8, 9, 10].map(i => (
                                                        <Star key={i} className="w-3 h-3 text-yellow-400 fill-yellow-400" />
                                                    ))}
                                                </div>
                                            </div>
                                        </label>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-white/80 text-sm font-medium mb-3">
                                        Rating Precision
                                    </label>
                                    <div className="space-y-2">
                                        <label className="flex items-center p-3 bg-white/5 border border-white/20 rounded-xl cursor-pointer hover:bg-white/10 transition">
                                            <input
                                                type="radio"
                                                name="precision"
                                                value="whole"
                                                checked={ratingSettings.precision === 'whole'}
                                                onChange={(e) => setRatingSettings({ ...ratingSettings, precision: e.target.value })}
                                                className="mr-3"
                                            />
                                            <div>
                                                <span className="text-white block">Whole Numbers</span>
                                                <span className="text-white/50 text-xs">1, 2, 3, 4, {ratingSettings.scale}</span>
                                            </div>
                                        </label>
                                        <label className="flex items-center p-3 bg-white/5 border border-white/20 rounded-xl cursor-pointer hover:bg-white/10 transition">
                                            <input
                                                type="radio"
                                                name="precision"
                                                value="decimal"
                                                checked={ratingSettings.precision === 'decimal'}
                                                onChange={(e) => setRatingSettings({ ...ratingSettings, precision: e.target.value })}
                                                className="mr-3"
                                            />
                                            <div>
                                                <span className="text-white block">Decimals</span>
                                                <span className="text-white/50 text-xs">3.5, 7.5, 8.0, etc.</span>
                                            </div>
                                        </label>
                                    </div>
                                </div>
                            </div>

                            <div className="bg-green-500/10 border border-green-500/30 rounded-xl p-4">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-white/80 text-sm font-medium mb-1">Preview</p>
                                        <p className="text-white/60 text-xs">Example rating: {getPreviewRating()} out of {ratingSettings.scale}</p>
                                    </div>
                                    <div className="flex items-center space-x-1">
                                        <Star className="w-6 h-6 text-yellow-400 fill-yellow-400" />
                                        <span className="text-white font-semibold text-lg">{getPreviewRating()}</span>
                                        <span className="text-white/50">/ {ratingSettings.scale}</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="pt-6 border-t border-white/20">
                            <h3 className="text-xl font-semibold text-white mb-4">Change Password</h3>
                            <p className="text-white/60 text-sm mb-4">Leave blank if you don&apos;t want to change your password</p>

                            <div className="space-y-4">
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