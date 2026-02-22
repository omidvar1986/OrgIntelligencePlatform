import React, { useState } from 'react';
import { X, User, Users } from 'lucide-react';
import { API_BASE } from '../services/api';

const AddNodeModal = ({ isOpen, onClose, onAdd }) => {
    const [type, setType] = useState('person');
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        role: '',
        team: '',
        type: 'Product', // for team
        department: 'Engineering' // for team
    });
    const [loading, setLoading] = useState(false);

    if (!isOpen) return null;

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            const endpoint = type === 'person' ? '/admin/person/' : '/admin/team/';
            const res = await fetch(`${API_BASE}${endpoint}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });

            if (res.ok) {
                onAdd();
                onClose();
                setFormData({ name: '', email: '', role: '', team: '', type: 'Product', department: 'Engineering' });
            } else {
                alert('Failed to create node');
            }
        } catch (err) {
            console.error(err);
            alert('Error creating node');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white dark:bg-slate-900 rounded-lg shadow-xl w-full max-w-md p-6">
                <div className="flex justify-between items-center mb-6">
                    <h3 className="text-xl font-semibold">Add New Node</h3>
                    <button onClick={onClose}><X className="h-5 w-5" /></button>
                </div>

                <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-lg mb-6">
                    <button
                        className={`flex-1 flex items-center justify-center gap-2 py-2 text-sm font-medium rounded-md transition-all ${type === 'person' ? 'bg-white shadow text-blue-600' : 'text-slate-500'}`}
                        onClick={() => setType('person')}
                    >
                        <User className="h-4 w-4" /> Person
                    </button>
                    <button
                        className={`flex-1 flex items-center justify-center gap-2 py-2 text-sm font-medium rounded-md transition-all ${type === 'team' ? 'bg-white shadow text-blue-600' : 'text-slate-500'}`}
                        onClick={() => setType('team')}
                    >
                        <Users className="h-4 w-4" /> Team
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium mb-1">Name</label>
                        <input
                            className="w-full px-3 py-2 border rounded-md dark:bg-slate-800 dark:border-slate-700"
                            value={formData.name}
                            onChange={e => setFormData({ ...formData, name: e.target.value })}
                            required
                        />
                    </div>

                    {type === 'person' ? (
                        <>
                            <div>
                                <label className="block text-sm font-medium mb-1">Email</label>
                                <input
                                    className="w-full px-3 py-2 border rounded-md dark:bg-slate-800 dark:border-slate-700"
                                    value={formData.email}
                                    onChange={e => setFormData({ ...formData, email: e.target.value })}
                                    required
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium mb-1">Role</label>
                                    <input
                                        className="w-full px-3 py-2 border rounded-md dark:bg-slate-800 dark:border-slate-700"
                                        value={formData.role}
                                        onChange={e => setFormData({ ...formData, role: e.target.value })}
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium mb-1">Team</label>
                                    <input
                                        className="w-full px-3 py-2 border rounded-md dark:bg-slate-800 dark:border-slate-700"
                                        value={formData.team}
                                        onChange={e => setFormData({ ...formData, team: e.target.value })}
                                        required
                                    />
                                </div>
                            </div>
                        </>
                    ) : (
                        <>
                            <div>
                                <label className="block text-sm font-medium mb-1">Type</label>
                                <select
                                    className="w-full px-3 py-2 border rounded-md dark:bg-slate-800 dark:border-slate-700"
                                    value={formData.type}
                                    onChange={e => setFormData({ ...formData, type: e.target.value })}
                                >
                                    <option value="Product">Product</option>
                                    <option value="Platform">Platform</option>
                                    <option value="Operations">Operations</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-1">Department</label>
                                <input
                                    className="w-full px-3 py-2 border rounded-md dark:bg-slate-800 dark:border-slate-700"
                                    value={formData.department}
                                    onChange={e => setFormData({ ...formData, department: e.target.value })}
                                    required
                                />
                            </div>
                        </>
                    )}

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full bg-blue-600 text-white py-2 rounded-md font-medium hover:bg-blue-700 disabled:opacity-50"
                    >
                        {loading ? 'Creating...' : 'Create Node'}
                    </button>
                </form>
            </div>
        </div>
    );
};

export default AddNodeModal;
