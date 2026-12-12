import { useState } from 'react';

import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { toast } from './ui';

export default function ProfileForm() {
    const { usuario, updateUser } = useAuth();
    const [profile, setProfile] = useState({
        name: usuario.name || '',
        lastName: usuario.lastName || '',
        phone: usuario.phone || '',
        documentType: usuario.documentType || '',
        documentNumber: usuario.documentNumber || ''
    });
    const [savingProfile, setSavingProfile] = useState(false);
    const [profileError, setProfileError] = useState('');

    const [passwords, setPasswords] = useState({
        currentPassword: '',
        newPassword: '',
        confirm: ''
    });
    const [savingPassword, setSavingPassword] = useState(false);
    const [passwordError, setPasswordError] = useState('');

    const saveProfile = async (event) => {
        event.preventDefault();
        setProfileError('');
        setSavingProfile(true);
        try {
            const response = await api.patch('/auth/profile', profile);
            updateUser(response.data);
            toast('success', 'Perfil actualizado correctamente.');
        } catch (error) {
            setProfileError(error.message);
        } finally {
            setSavingProfile(false);
        }
    };

    const savePassword = async (event) => {
        event.preventDefault();
        setPasswordError('');
        if (passwords.newPassword !== passwords.confirm) {
            setPasswordError('Las contraseñas no coinciden.');
            return;
        }
        setSavingPassword(true);
        try {
            await api.patch('/auth/password', {
                currentPassword: passwords.currentPassword,
                newPassword: passwords.newPassword
            });
            setPasswords({ currentPassword: '', newPassword: '', confirm: '' });
            toast('success', 'Contraseña actualizada correctamente.');
        } catch (error) {
            setPasswordError(error.message);
        } finally {
            setSavingPassword(false);
        }
    };

    return (
        <div className="row g-3">
            <div className="col-lg-6">
                <div className="card-panel h-100">
                    <h2>Datos personales</h2>
                    <form onSubmit={saveProfile} className="d-grid gap-3">
                        {profileError && <div className="alert alert-danger py-2 mb-0">{profileError}</div>}
                        <div className="row g-2">
                            <div className="col-sm-6">
                                <label className="form-label" htmlFor="profile-name">Nombre</label>
                                <input id="profile-name" className="form-control" required maxLength={80}
                                    value={profile.name}
                                    onChange={(e) => setProfile({ ...profile, name: e.target.value })} />
                            </div>
                            <div className="col-sm-6">
                                <label className="form-label" htmlFor="profile-lastname">Apellido</label>
                                <input id="profile-lastname" className="form-control" maxLength={80}
                                    value={profile.lastName}
                                    onChange={(e) => setProfile({ ...profile, lastName: e.target.value })} />
                            </div>
                        </div>
                        <div>
                            <label className="form-label" htmlFor="profile-email">Correo</label>
                            <input id="profile-email" className="form-control" value={usuario.email || ''} disabled />
                            <div className="form-text">El correo solo puede cambiarlo el administrador.</div>
                        </div>
                        <div className="row g-2">
                            <div className="col-sm-5">
                                <label className="form-label" htmlFor="profile-doctype">Tipo de documento</label>
                                <select id="profile-doctype" className="form-select"
                                    value={profile.documentType}
                                    onChange={(e) => setProfile({ ...profile, documentType: e.target.value })}>
                                    <option value="">Sin definir</option>
                                    <option value="CC">Cédula de ciudadanía</option>
                                    <option value="CE">Cédula de extranjería</option>
                                    <option value="NIT">NIT</option>
                                    <option value="PAS">Pasaporte</option>
                                </select>
                            </div>
                            <div className="col-sm-7">
                                <label className="form-label" htmlFor="profile-docnumber">Número de documento</label>
                                <input id="profile-docnumber" className="form-control" maxLength={30}
                                    value={profile.documentNumber}
                                    onChange={(e) => setProfile({ ...profile, documentNumber: e.target.value })} />
                            </div>
                        </div>
                        <div>
                            <label className="form-label" htmlFor="profile-phone">Teléfono</label>
                            <input id="profile-phone" className="form-control" maxLength={20}
                                value={profile.phone}
                                onChange={(e) => setProfile({ ...profile, phone: e.target.value })} />
                        </div>
                        <button className="btn btn-primary" disabled={savingProfile}>
                            {savingProfile ? 'Guardando...' : 'Guardar cambios'}
                        </button>
                    </form>
                </div>
            </div>

            <div className="col-lg-6">
                <div className="card-panel h-100">
                    <h2>Cambiar contraseña</h2>
                    <form onSubmit={savePassword} className="d-grid gap-3">
                        {passwordError && <div className="alert alert-danger py-2 mb-0">{passwordError}</div>}
                        <div>
                            <label className="form-label" htmlFor="current-password">Contraseña actual</label>
                            <input id="current-password" type="password" className="form-control" required
                                value={passwords.currentPassword}
                                onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })} />
                        </div>
                        <div>
                            <label className="form-label" htmlFor="new-password">Nueva contraseña</label>
                            <input id="new-password" type="password" className="form-control" required minLength={8}
                                value={passwords.newPassword}
                                onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })} />
                            <div className="form-text">Mínimo 8 caracteres, con al menos una letra y un número.</div>
                        </div>
                        <div>
                            <label className="form-label" htmlFor="confirm-password">Confirmar nueva contraseña</label>
                            <input id="confirm-password" type="password" className="form-control" required minLength={8}
                                value={passwords.confirm}
                                onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })} />
                        </div>
                        <button className="btn btn-outline-primary" disabled={savingPassword}>
                            {savingPassword ? 'Actualizando...' : 'Actualizar contraseña'}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
}
