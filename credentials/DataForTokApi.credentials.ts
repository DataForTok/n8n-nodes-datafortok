import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class DataForTokApi implements ICredentialType {
	name = 'dataForTokApi';

	displayName = 'DataForTok API';

	icon: Icon = {
		light: 'file:../icons/datafortok.svg',
		dark: 'file:../icons/datafortok.dark.svg',
	};

	documentationUrl = 'https://datafortok.com/docs/authentication';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			placeholder: 'sk_live_...',
			description:
				'Your DataForTok API key from https://datafortok.com/dashboard/keys. A live key (sk_live_...) returns real data and spends credits; a sandbox key (sk_test_...) returns free sample data.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials?.apiKey}}',
			},
		},
	};

	// GET /v1/account reads the balance and costs no credits.
	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://api.datafortok.com',
			url: '/v1/account',
			method: 'GET',
		},
	};
}
