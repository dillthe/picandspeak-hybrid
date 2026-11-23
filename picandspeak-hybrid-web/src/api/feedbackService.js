import api from './axios';

/**
 * Submit user feedback.
 * @param {string} message
 */
export const sendFeedback = async (message) => {
  await api.post('/feedback', { message });
};
