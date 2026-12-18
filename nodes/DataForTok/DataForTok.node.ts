import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestOptions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError, sleep } from 'n8n-workflow';

const API_BASE = 'https://api.datafortok.com';
const CREDENTIAL = 'dataForTokApi';
const POLL_INTERVAL_MS = 3000;
const MAX_RETRIES = 3;

/** Which endpoint each resource calls, and how its input is built. */
const ENDPOINTS: Record<string, { path: string; label: string }> = {
	profile: { path: '/v1/tiktok/profile', label: 'TikTok profile' },
	video: { path: '/v1/tiktok/video', label: 'TikTok video' },
};

/** Messages that tell the user what to do next, by the API's error code. */
const HINTS: Record<string, string> = {
	unauthenticated:
		'Check the API key in the DataForTok credential. Keys are at https://datafortok.com/dashboard/keys.',
	insufficient_credits:
		'Your DataForTok balance does not cover this job. Add credits at https://datafortok.com/dashboard/billing.',
	api_key_cap_reached:
		"This API key reached its monthly credit cap. Raise it at https://datafortok.com/dashboard/keys.",
	validation_failed:
		'The input was refused. Usernames are 2 to 24 letters, digits, underscores and periods; video URLs look like https://www.tiktok.com/@user/video/<id>.',
	rate_limited: 'Too many requests. The API allows 120 new jobs per minute per account.',
	capacity_reached:
		"Today's capacity for real-data jobs is used up. Nothing was charged; retry after midnight UTC.",
};

interface ApiResponse {
	statusCode: number;
	headers: IDataObject;
	body: IDataObject;
}

interface Job extends IDataObject {
	id: string;
	status: 'queued' | 'running' | 'succeeded' | 'failed';
	results?: IDataObject[] | null;
	unavailable?: IDataObject | null;
	error?: IDataObject | null;
}

export class DataForTok implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'DataForTok',
		name: 'dataForTok',
		icon: { light: 'file:../../icons/datafortok.svg', dark: 'file:../../icons/datafortok.dark.svg' },
		group: ['input'],
		version: 1,
		subtitle: '={{$parameter["resource"] + ": " + $parameter["operation"]}}',
		description:
			'Get public TikTok profiles and videos as JSON with the DataForTok API: no TikTok login, pay per result',
		defaults: { name: 'DataForTok' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: CREDENTIAL, required: true }],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Profile', value: 'profile' },
					{ name: 'Video', value: 'video' },
				],
				default: 'profile',
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['profile'] } },
				options: [
					{
						name: 'Get',
						value: 'get',
						action: 'Get a profile',
						description:
							'Get a public profile: exact follower, following, like and video counts, bio, avatar, verified and private flags',
					},
				],
				default: 'get',
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['video'] } },
				options: [
					{
						name: 'Get',
						value: 'get',
						action: 'Get a video',
						description:
							'Get one public video or photo post by URL: plays, likes, comments, shares, saves, caption, author, sound, hashtags and media URLs',
					},
				],
				default: 'get',
			},
			{
				displayName: 'Username',
				name: 'username',
				type: 'string',
				required: true,
				default: '',
				placeholder: 'tiktok',
				description:
					'TikTok username, @name or profile URL (https://www.tiktok.com/@name). Case and a leading @ are ignored.',
				displayOptions: { show: { resource: ['profile'], operation: ['get'] } },
			},
			{
				displayName: 'Video URL',
				name: 'videoUrl',
				type: 'string',
				required: true,
				default: '',
				placeholder: 'https://www.tiktok.com/@user/video/1234567890123456789',
				description:
					'Video or photo-post URL, the numeric video ID, or a short share link (vm.tiktok.com, vt.tiktok.com, tiktok.com/t/)',
				displayOptions: { show: { resource: ['video'], operation: ['get'] } },
			},
			{
				displayName: 'Options',
				name: 'options',
				type: 'collection',
				placeholder: 'Add Option',
				default: {},
				options: [
					{
						displayName: 'Include Job Metadata',
						name: 'includeJobMetadata',
						type: 'boolean',
						default: false,
						description:
							'Whether to add a "job" field to each item with the job ID, credits charged, cache hit and scrape time',
					},
					{
						displayName: 'Max Wait (Seconds)',
						name: 'maxWaitSeconds',
						type: 'number',
						typeOptions: { minValue: 10, maxValue: 900 },
						default: 300,
						description:
							'How long to wait for a job in total. The API holds the request open for up to 60 seconds, then the node polls the job.',
					},
				],
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];
		const executionId = this.getExecutionId();
		const nodeId = this.getNode().id;

		const call = async (
			options: IHttpRequestOptions,
			itemIndex: number,
		): Promise<ApiResponse> => {
			for (let attempt = 0; ; attempt++) {
				const response = (await this.helpers.httpRequestWithAuthentication.call(
					this,
					CREDENTIAL,
					{ ...options, json: true, returnFullResponse: true, ignoreHttpStatusErrors: true },
				)) as ApiResponse;
				const status = response.statusCode;
				if (status === 200 || status === 202) return response;

				const error = (response.body?.error ?? {}) as IDataObject;
				const code = String(error.code ?? `http_${status}`);
				// Retries reuse the same Idempotency-Key, so a retried job is never charged twice.
				if ((status === 429 || status >= 500) && code !== 'capacity_reached' && attempt < MAX_RETRIES) {
					const retryAfter = Number(response.headers?.['retry-after']);
					await sleep((Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : 2 * (attempt + 1)) * 1000);
					continue;
				}
				throw new NodeOperationError(
					this.getNode(),
					`DataForTok API error ${status} (${code}): ${String(error.message ?? 'request refused')}`,
					{ itemIndex, description: HINTS[code] ?? `Request id: ${String(error.requestId ?? 'n/a')}` },
				);
			}
		};

		for (let itemIndex = 0; itemIndex < items.length; itemIndex++) {
			try {
				const resource = this.getNodeParameter('resource', itemIndex) as string;
				const endpoint = ENDPOINTS[resource];
				if (!endpoint) {
					throw new NodeOperationError(this.getNode(), `Unknown resource: ${resource}`, { itemIndex });
				}
				const options = this.getNodeParameter('options', itemIndex, {}) as IDataObject;
				const includeJobMetadata = options.includeJobMetadata === true;
				const maxWaitMs = Number(options.maxWaitSeconds ?? 300) * 1000;

				const body: IDataObject =
					resource === 'profile'
						? { username: (this.getNodeParameter('username', itemIndex) as string).trim() }
						: { url: (this.getNodeParameter('videoUrl', itemIndex) as string).trim() };

				const started = Date.now();
				const created = await call(
					{
						method: 'POST',
						url: `${API_BASE}${endpoint.path}`,
						qs: { wait: 'true' },
						body,
						headers: { 'Idempotency-Key': `n8n-${executionId}-${nodeId}-${itemIndex}` },
						timeout: 75_000,
					},
					itemIndex,
				);

				let job = created.body as Job;
				// 202: the job outlived the API's wait. Poll it; reading a job costs nothing.
				while (job.status !== 'succeeded' && job.status !== 'failed') {
					if (Date.now() - started > maxWaitMs) {
						throw new NodeOperationError(
							this.getNode(),
							`${endpoint.label} job ${job.id} is still ${job.status} after ${maxWaitMs / 1000} seconds`,
							{ itemIndex, description: `Read it later with GET ${API_BASE}/v1/jobs/${job.id}, or raise Max Wait.` },
						);
					}
					await sleep(POLL_INTERVAL_MS);
					const polled = await call(
						{ method: 'GET', url: `${API_BASE}/v1/jobs/${encodeURIComponent(job.id)}` },
						itemIndex,
					);
					job = polled.body as Job;
				}

				if (job.status === 'failed') {
					const error = (job.error ?? {}) as IDataObject;
					throw new NodeOperationError(
						this.getNode(),
						`${endpoint.label} job failed (${String(error.code ?? 'unknown')}): ${String(error.message ?? '')}`,
						{ itemIndex, description: 'Failed jobs are not charged. Try again later.' },
					);
				}

				const cache = (job.cache ?? {}) as IDataObject;
				const meta: IDataObject = {
					id: job.id,
					creditsCharged: job.creditsCharged,
					mode: job.mode,
					cacheHit: cache.hit === true,
					scrapedAt: cache.hit === true ? cache.scrapedAt : job.finishedAt,
				};

				if (job.unavailable) {
					// TikTok has no data for this input (not found, banned, deleted or private).
					// The job succeeded (charged as one result); output one item saying so.
					returnData.push({
						json: { unavailable: job.unavailable, input: job.input, ...(includeJobMetadata ? { job: meta } : {}) },
						pairedItem: { item: itemIndex },
					});
					continue;
				}

				for (const result of job.results ?? []) {
					returnData.push({
						json: includeJobMetadata ? { ...result, job: meta } : result,
						pairedItem: { item: itemIndex },
					});
				}
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({
						json: { error: (error as Error).message },
						pairedItem: { item: itemIndex },
					});
					continue;
				}
				if (error.context) {
					// Already a node error: keep its message and description, add the item.
					error.context.itemIndex = itemIndex;
					throw new NodeOperationError(this.getNode(), error, {
						itemIndex,
						description: error.description,
					});
				}
				throw new NodeOperationError(this.getNode(), error as Error, { itemIndex });
			}
		}

		return [returnData];
	}
}
