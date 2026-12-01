import ResponseFormatter from '../utils/responseFormatter.js';
import logger from '../config/logger.js';
import clientContainer from '../../services/client/Dependencies/dependencies.js';

/**
 * Middleware to validate API keys against the database.
 * Used for external services posting events.
 */
const validateApiKey = async (req, res, next) => {
    try {
        const apiKey = req.headers['x-api-key'];

        // 1. API key must be present
        if (!apiKey) {
            logger.warn('API request without API key', {
                path: req.path,
                ip: req.ip,
            });

            return res
                .status(401)
                .json(ResponseFormatter.error('API key is required', 401));
        }

        // 2. Look up the client and API key in the database
        const result = await clientContainer.services.clientServices.getClientByApiKey(apiKey);

        if (!result) {
            logger.warn('Invalid API key attempted', {
                path: req.path,
                ip: req.ip,
                apiKey: apiKey.substring(0, 8) + '...', // log only a partial key for security
            });

            return res
                .status(403)
                .json(ResponseFormatter.error('Invalid API key', 403));
        }

        const { client, apiKey: apiKeyObj } = result;

        // 3. Client account must be active
        if (!client.isActive) {
            logger.warn('Inactive client attempted API access', {
                path: req.path,
                ip: req.ip,
                clientId: client._id,
            });

            return res
                .status(403)
                .json(ResponseFormatter.error('Client account is inactive', 403));
        }

        // Usage limits removed: no monthly usage checks

        // 4. API key must have ingest permission
        if (!apiKeyObj.permissions?.canIngest) {
            logger.warn('API key without ingest permission attempted access', {
                path: req.path,
                ip: req.ip,
                apiKeyId: apiKeyObj._id,
            });

            return res
                .status(403)
                .json(ResponseFormatter.error('API key does not have ingest permissions', 403));
        }

        // No API key usage tracking required

        // 5. Attach client and API key info to the request
        req.client = client;
        req.apiKey = apiKeyObj;

        logger.debug('API key validated successfully', {
            clientId: client._id,
            clientName: client.name,
            apiKeyId: apiKeyObj._id,
        });

        next();
    } catch (error) {
        logger.error('Error validating API key:', error);

        return res
            .status(500)
            .json(ResponseFormatter.error('Internal server error', 500));
    }
};

export default validateApiKey;